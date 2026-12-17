// js/runner.js — Mattelöparen: svara rätt i tid för att hoppa över hindren!
// Canvas-baserat arcade-läge med parallax, squash & stretch och partiklar.
import { state, playSound, addReward } from './core.js';

let R = null;
// Loop-generation: varje nytt spel ogiltigförklarar alla äldre
// rAF-loopar direkt. Utan detta staplades en ny loop per omstart —
// gameOver() stoppade aldrig loopen och runnerGo() städade inte —
// så efter N spelrundor gjordes N fulla tick+draw per frame tills
// huvudtråden mättades och sidan slutade svara. Lömskt nog märktes
// ingen fartskillnad: dt-stegningen höll tempot korrekt ändå.
let runnerLoopGen = 0; // runtime
let runnerLive = null; // nätverkssession för live-race
let peerJsReady = null;

const MODES = {
    add: { icon: '➕', label: 'Addition' },
    sub: { icon: '➖', label: 'Subtraktion' },
    mult: { icon: '✖️', label: 'Multiplikation' },
    mix: { icon: '🎲', label: 'Blandat' }
};
const RUNNER_HS_KEY = 'runnerHighscores-v1';
const RUNNER_PIXELS_PER_METER = 20;

function runnerMeters(dist) {
    return Math.max(0, Math.floor(dist / RUNNER_PIXELS_PER_METER));
}

function normalizeRunnerRecord(value) {
    if (!value || typeof value !== 'object') return null;
    const rec = {
        meters: Math.max(0, Math.floor(Number(value.meters) || 0)),
        level: Math.max(1, Math.floor(Number(value.level) || 1)),
        cleared: Math.max(0, Math.floor(Number(value.cleared) || 0)),
        streak: Math.max(0, Math.floor(Number(value.streak) || 0)),
        difficulty: typeof value.difficulty === 'string' ? value.difficulty : '',
        date: typeof value.date === 'string' ? value.date : ''
    };
    return rec.meters > 0 ? rec : null;
}

// highscore sparas per räknesätt OCH inmatningsläge — alternativläget
// är igenkänning, inte produktion, så dess rekord räknas som sina egna
function hsKey(mode) {
    return localStorage.getItem('runnerInputMode') === 'choice' ? mode + ':val' : mode;
}

function loadRunnerHighscores() {
    try {
        const parsed = JSON.parse(localStorage.getItem(RUNNER_HS_KEY) || '{}');
        const out = {};
        for (const key of Object.keys(parsed || {})) {
            const base = key.replace(/:val$/, '');
            if (!MODES[base]) continue;
            const rec = normalizeRunnerRecord(parsed[key]);
            if (rec) out[key] = rec;
        }
        return out;
    } catch (e) {
        return {};
    }
}

function saveRunnerHighscore(mode, result) {
    const scores = loadRunnerHighscores();
    const key = hsKey(mode);
    const previous = scores[key] || null;
    const isRecord = result.meters > 0 && (!previous || result.meters > previous.meters || (result.meters === previous.meters && result.level > previous.level));
    if (isRecord) {
        scores[key] = result;
        try { localStorage.setItem(RUNNER_HS_KEY, JSON.stringify(scores)); } catch (e) {}
    }
    return { previous, isRecord, record: isRecord ? result : previous };
}

// addition/subtraktion innehåller bara ental (1–9) de första nivåerna —
// mjukstart oavsett svårighetsgrad, exakt som i övningarna

// 🔲 Alternativlägets distraktorer — kvaliteten sitter i att felen
// är PLAUSIBLA och varierade: ett strukturfel (den klassiska missen
// för räknesättet), ett nära-räknat fel och ett medelavståndsfel.
// Elimination ska kräva matematik, inte bara avståndskoll.
function genOptions(q, rand) {
    const c = q.answer;
    const structural = [];
    const addM = q.text.match(/^(\d+) \+ (\d+)$/);
    const subM = q.text.match(/^(\d+) − (\d+)$/);
    const mulM = q.text.match(/^(\d+) × (\d+)$/);
    if (addM) {
        const a = +addM[1], b = +addM[2];
        const big = Math.max(a, b), small = Math.min(a, b);
        // den klassiska: glömd tio vid tiolägesbrygga (8+5 → 3 istället för 13)
        if ((big % 10) + small > 10 && c - 10 > 0) structural.push(c - 10);
        if (big >= 10) structural.push(c - 5, c + 5); // platsvärdesröra vid tvåsiffrigt
    } else if (subM) {
        const a = +subM[1], b = +subM[2];
        // feloperation: adderat istället för subtraherat
        if (a + b <= 99 && a + b !== c) structural.push(a + b);
        // tiofel i bryggan
        if (c + 10 !== a + b) structural.push(c + 10);
    } else if (mulM) {
        const a = +mulM[1], b = +mulM[2];
        const big = Math.max(a, b);
        // off-by-one-grupp: 3×4 misstaget som 2×4 eller 4×4 — DEN klassiska
        if (c - big > 0) structural.push(c - big);
        structural.push(c + big);
    }
    // unika, giltiga, inte rätt svar
    const struktur = [...new Set(structural)].filter(v => v > 0 && v !== c);
    // blanda strukturfelen seeded/blandat
    for (let i = struktur.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [struktur[i], struktur[j]] = [struktur[j], struktur[i]];
    }
    const picked = [];
    // plats 1: ett strukturfel om det finns
    if (struktur.length) picked.push(struktur[0]);
    // plats 2: nära-räknat (±1/±2) — det vanligaste fallet av alla
    for (const d of [1, -1, 2, -2]) {
        if (picked.length >= 2) break;
        const v = c + d;
        if (v >= 0 && !picked.includes(v) && v !== c) picked.push(v);
    }
    // plats 3: medelavstånd eller ytterligare struktur — spridning!
    for (const v of [...struktur.slice(1), c + 3, c - 3, c + 5, c - 5, c + 4, c - 4]) {
        if (picked.length >= 3) break;
        if (v >= 0 && v !== c && !picked.includes(v)) picked.push(v);
    }
    let filler = c + 6;
    while (picked.length < 3) { if (filler !== c && !picked.includes(filler)) picked.push(filler); filler++; }
    const opts = [...picked.slice(0, 3), c];
    for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    return opts;
}

// 💡 Scaffoldade tips — ZPD-ställningen. Upprepade fel på samma
// hinder betyder att frågan ligger utanför elevens zon; tipset ger
// en STRATEGI (inte svaret) som flyttar frågan inom räckhåll.
function makeHint(text) {
    const addM = text.match(/^(\d+) \+ (\d+)$/);
    if (addM) {
        const a = +addM[1], b = +addM[2];
        const big = Math.max(a, b), small = Math.min(a, b);
        // tioläges-brygga: t.ex. 8 + 5 → 8 + 2 = 10, sedan 10 + 3
        const ones = big % 10;
        if (ones !== 0 && ones + small > 10 && big < 100 && small <= 9) {
            const toTen = 10 - ones, rest = small - toTen;
            return `💡 Tips: dela upp! ${big} + ${toTen} = ${big + toTen} — sedan ${big + toTen} + ${rest} = ?`;
        }
        return `💡 Tips: börja på ${big} och räkna upp ${small} steg till`;
    }
    const subM = text.match(/^(\d+) − (\d+)$/);
    if (subM) {
        const a = +subM[1], b = +subM[2];
        return `💡 Tips: räkna upp från ${b} till ${a} — hur många steg är det?`;
    }
    const mulM = text.match(/^(\d+) × (\d+)$/);
    if (mulM) {
        const a = +mulM[1], b = +mulM[2];
        const small = Math.min(a, b), big = Math.max(a, b);
        return `💡 Tips: ${small} × ${big} är ${big} + ${big}${small > 2 ? ' + …' : ''} (${small} gånger)`;
    }
    return '💡 Tips: räkna en bit i taget';
}

// Nivåtrappan för +/−: varje nivå har sina EGNA tak, så stegen blir
// många och små istället för de gamla platta banden (nivå 1–3 var
// identiska, sen kom en klippa rakt in i 100% tvåsiffrigt).
// Nivå 1: ental till 6. Nivå 2: ental till 9. Nivå 3: tonårstal +
// ental. Nivå 4: båda sidor upp till 15. Sen växer taken mjukt.
function ladderCaps(levelNum) {
    if (levelNum <= 1) return { capA: 6, capB: 6, minA: 1, minB: 1 };
    if (levelNum === 2) return { capA: 9, capB: 9, minA: 1, minB: 1 };
    if (levelNum === 3) return { capA: 15, capB: 9, minA: 7, minB: 2 };
    if (levelNum === 4) return { capA: 15, capB: 15, minA: 8, minB: 5 };
    if (levelNum === 5) return { capA: 20, capB: 15, minA: 10, minB: 5 };
    if (levelNum === 6) return { capA: 25, capB: 20, minA: 12, minB: 8 };
    // nivå 7+: exponentiell men mjuk tillväxt — ~13% per nivå
    const g = Math.pow(1.13, levelNum - 6);
    return {
        capA: Math.min(99, Math.round(25 * g)),
        capB: Math.min(99, Math.round(20 * g)),
        minA: 12, minB: 8
    };
}

function genQuestion(mode, levelNum = 1, adapt = 1, difficulty = null, rand = Math.random) {
    const lvl = difficulty || state.difficulty || 'easy';
    const sc = adapt; // adaptiv svårighet: 0.4 (mycket enklare) – 1.6
    const m = mode === 'mix' ? ['add', 'sub', 'mult'][Math.floor(rand() * 3)] : mode;
    if (m === 'add' || m === 'sub') {
        // svårighetsvalet modulerar taken måttligt — trappans form
        // är densamma för alla, bara lite brantare eller mildare
        const dscale = lvl === 'easy' ? 1 : lvl === 'medium' ? 1.2 : 1.4;
        const { capA, capB, minA, minB } = ladderCaps(levelNum);
        const cA = Math.max(minA + 1, Math.round(capA * dscale * sc));
        const cB = Math.max(minB + 1, Math.round(capB * dscale * sc));
        if (m === 'add') {
            const a = minA + Math.floor(rand() * (cA - minA + 1));
            const b = minB + Math.floor(rand() * (cB - minB + 1));
            return { text: `${a} + ${b}`, answer: a + b };
        }
        // subtraktion: samma tak, men alltid positiva svar — b dras
        // i [1, min(cB, a−1)] så det aldrig blir negativt
        const aMin = Math.max(2, minA);
        const a = aMin + Math.floor(rand() * (cA - aMin + 1));
        const hiB = Math.max(1, Math.min(cB, a - 1));
        const b = 1 + Math.floor(rand() * hiB);
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const cap = lvl === 'easy' ? 5 : lvl === 'medium' ? 10 : 12;
    const capA = Math.max(2, Math.round(cap * sc));
    const maxA = Math.min(15, capA + Math.floor((levelNum - 1) / 2)), maxB = maxA === capA ? capA : Math.min(15, capA + 1);
    const a = 2 + Math.floor(rand() * (maxA - 1)), b = 2 + Math.floor(rand() * (maxB - 1));
    return { text: `${a} × ${b}`, answer: a * b };
}

// turbosträckans minifrågor — medvetet enkla: hela poängen är att
// eleven ska kunna svara i ett enda andetag så räven hoppar i rask
// takt. Men de växer lite grand med spelet (boost) så att de inte
// blir helt barnsliga på högre nivåer — alltid lättare än vanliga hinder.
// 💀 dödskallens fråga — trivial med flit. Fällan är inte räkningen
// utan uppmärksamheten: det enkla svaret lockar till reflexsvar,
// och det är exakt den impulsen eleven ska lära sig att hålla tillbaka.
function genSkullQuestion(rand) {
    const m = ['add', 'sub', 'mult'][Math.floor(rand() * 3)];
    if (m === 'add') {
        const a = 1 + Math.floor(rand() * 3), b = 1 + Math.floor(rand() * 3);
        return { text: `${a} + ${b}`, answer: a + b };
    }
    if (m === 'sub') {
        const a = 2 + Math.floor(rand() * 3), b = 1 + Math.floor(rand() * a);
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const a = 2 + Math.floor(rand() * 2), b = 2 + Math.floor(rand() * 2);
    return { text: `${a} × ${b}`, answer: a * b };
}

function genMiniQuestion(mode, rand, levelNum = 1) {
    const boost = levelNum >= 7 ? 2 : levelNum >= 4 ? 1 : 0;
    const m = mode === 'mix' ? ['add', 'sub', 'mult'][Math.floor(rand() * 3)] : mode;
    if (m === 'add') {
        const a = 1 + Math.floor(rand() * (3 + boost)); // 1–3 … 1–5
        const b = 1 + Math.floor(rand() * (4 + boost)); // 1–4 … 1–6
        return { text: `${a} + ${b}`, answer: a + b };
    }
    if (m === 'sub') {
        const a = 2 + Math.floor(rand() * (4 + boost)); // 2–5 … 2–7
        const b = 1 + Math.floor(rand() * a); // aldrig negativt
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const a = 1 + Math.floor(rand() * (3 + boost)); // 1–3 … 1–5
    const b = 2 + Math.floor(rand() * (2 + boost)); // 2–3 … 2–4
    return { text: `${a} × ${b}`, answer: a * b };
}

// Turbosträckor bestäms av hinder-index, inte av slumpläget vid
// spawn-tillfället — då kan liveloppets båda spelare räkna ut exakt
// samma sträckor var för sig. Varje block om 8 hinder slumpar (med
// egen seed) om platserna 3–5 i blocket blir en turbosträcka.
const MINI_BLOCK = 8, MINI_SLOTS = [3, 4, 5];

// spelbara figurer — barn älskar att välja sin egen löpare. Rent
// kosmetiskt men stort engagemang per arbetsminut.
// emoji i profil som tittar åt VÄNSTER måste spegelvändas — annars
// springer figuren baklänges. Frontala ansikten behöver inget.
const RUNNER_CHARS = ['🦊', '🐰', '🦁', '🐸', '🐼', '🦄'];
const FLIPPED_CHARS = new Set(['🦄']);
function runnerChar() {
    const c = localStorage.getItem('runnerChar') || '🦊';
    return RUNNER_CHARS.includes(c) ? c : '🦊';
}
export function runnerInputMode(m) {
    localStorage.setItem('runnerInputMode', m === 'choice' ? 'choice' : 'write');
    playSound('click');
    showRunnerMenu();
}

export function runnerPickChar(c) {
    if (!RUNNER_CHARS.includes(c)) return;
    localStorage.setItem('runnerChar', c);
    playSound('click');
    showRunnerMenu();
}
function isMiniIdx(idx, seed) {
    const block = Math.floor(idx / MINI_BLOCK);
    const slot = idx - block * MINI_BLOCK;
    if (!MINI_SLOTS.includes(slot)) return false;
    return mulberry32((seed + block * 7919 + 3) >>> 0)() < 0.42;
}

function turboBlockActive(block, seed) {
    return mulberry32((seed + block * 7919 + 3) >>> 0)() < 0.42;
}

// rushstjärnan väntar på plats 6 i turboblocket — strax efter de tre
// små hindren. Samma indexbaserade princip: båda livespelarna ser
// exakt samma stjärnor, och om stjärnan är "död" (bruten sträcka)
// är det en spelarlokal detalj, inte en serieförändring.
function isStarIdx(idx, seed) {
    const block = Math.floor(idx / MINI_BLOCK);
    return idx - block * MINI_BLOCK === 6 && turboBlockActive(block, seed);
}

// test-/felsökningshjälp: läs åtkomst till spel-state (används av
// ad-hoc browsertester, påverkar inte spelet)
export function getRunnerState() { return R; }

// vilken version kör vi? Läses ur sw.js (serveras ur samma versionscache
// som resten av skalet — alltid konsekvent). Används för live-handshaken:
// olika versioner = olika hinderlogik = olika banor.
async function runnerAppVersion() {
    if (window.__runnerAppV) return window.__runnerAppV;
    try {
        const txt = await (await fetch('sw.js')).text();
        const m = txt.match(/matteapp-v(\d+)/);
        window.__runnerAppV = m ? 'v' + m[1] : '?';
    } catch (e) { window.__runnerAppV = '?'; }
    return window.__runnerAppV;
}

export function startRunner() {
    runnerAppVersion(); // sparka igång i bakgrunden — cachas i window
    playSound('click');
    const overlay = document.getElementById('runner-overlay');
    if (!overlay) return;
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    showRunnerMenu();
}

export function closeRunner() {
    if (runnerLive) runnerLiveCleanup(true);
    document.getElementById('runner-live-lobby')?.remove();
    document.getElementById('runner-live-result')?.remove();
    document.getElementById('runner-live-wait')?.remove();
    document.getElementById('runner-countdown')?.remove();
    if (R) { cancelAnimationFrame(R.raf); R = null; }
    document.getElementById('runner-overlay')?.classList.add('hidden');
    document.body.style.overflow = '';
    window.speechSynthesis?.cancel();
    playSound('click');
}

function showRunnerMenu() {
    document.getElementById('runner-menu').classList.remove('hidden');
    document.getElementById('runner-game').classList.add('hidden');
    const cur = runnerChar();
    const hero = document.getElementById('runner-hero');
    if (hero) hero.textContent = cur;
    const charsEl = document.getElementById('runner-chars');
    if (charsEl) {
        charsEl.innerHTML = '<div class="text-sky-200 font-bold text-xs mb-1.5 uppercase tracking-wide">Välj din löpare</div>' +
            '<div class="flex gap-2 justify-center">' + RUNNER_CHARS.map(c =>
                `<button onclick="runnerPickChar('${c}')" class="text-3xl w-12 h-12 rounded-xl transition-all ${c === cur ? 'bg-amber-300/90 scale-110 shadow-lg ring-2 ring-amber-200' : 'bg-white/10 hover:bg-white/25'}">${c}</button>`
            ).join('') + '</div>';
    }
    // inmatningsläge: skriv själv eller välj bland fyra rimliga
    // alternativ. Alternativläget är solo-only — i livelopp skulle
    // igenkänning kontra produktion vara en orättvis asymmetri.
    const modeEl = document.getElementById('runner-inputmode');
    if (modeEl) {
        const choice = localStorage.getItem('runnerInputMode') === 'choice';
        modeEl.innerHTML = '<div class="text-sky-200 font-bold text-xs mb-1.5 uppercase tracking-wide">Svara genom att</div>' +
            '<div class="flex gap-2 justify-center">' +
            `<button onclick="runnerInputMode('write')" class="px-4 py-2 rounded-xl font-bold text-sm transition-all ${!choice ? 'bg-amber-300/90 text-slate-900 shadow-lg ring-2 ring-amber-200' : 'bg-white/10 text-white hover:bg-white/25'}">✍️ Skriva svaret</button>` +
            `<button onclick="runnerInputMode('choice')" class="px-4 py-2 rounded-xl font-bold text-sm transition-all ${choice ? 'bg-amber-300/90 text-slate-900 shadow-lg ring-2 ring-amber-200' : 'bg-white/10 text-white hover:bg-white/25'}">🔲 Välja alternativ</button>` +
            '</div>';
    }
    document.getElementById('runner-modes').innerHTML = Object.entries(MODES).map(([k, m]) =>
        `<button onclick="runnerGo('${k}')" class="runner-mode-btn">${m.icon}<span>${m.label}</span></button>`).join('') +
        `<button onclick="openRunnerLiveLobby()" class="runner-mode-btn runner-mode-live">⚡<span>Live-race</span></button>`;
    const scores = loadRunnerHighscores();
    const rows = Object.entries(MODES).map(([key, m]) => {
        const rec = scores[key];
        const recVal = scores[key + ':val'];
        const cell = (r) => r
            ? `<span class="text-white font-black text-xs whitespace-nowrap">${r.meters} m • nivå ${r.level}</span>`
            : '<span class="text-sky-300/80 font-bold text-xs">Inget än</span>';
        const writeRow = `<div class="flex items-center justify-between gap-2 bg-slate-950/20 rounded-xl px-2.5 py-2">
            <span class="text-sky-100 font-bold text-xs">${m.icon} ${m.label}</span>${cell(rec)}</div>`;
        // alternativ-raden syns bara om det finns ett rekord i den —
        // annars skulle panelen dubbleras av tomma rader
        const valRow = recVal ? `<div class="flex items-center justify-between gap-2 bg-slate-950/20 rounded-xl px-2.5 py-2">
            <span class="text-sky-100 font-bold text-xs">${m.icon} ${m.label} 🔲</span>${cell(recVal)}</div>` : '';
        return writeRow + valRow;
    }).join('');
    const legacyBest = Number(localStorage.getItem('runnerBest') || 0);
    document.getElementById('runner-best').innerHTML = `
        <div class="mx-auto max-w-xl bg-white/10 border border-white/15 rounded-2xl px-3 py-3 shadow-lg backdrop-blur-sm">
            <div class="text-white font-black text-sm uppercase tracking-wide mb-2">🏆 Dina rekord</div>
            <div class="grid sm:grid-cols-2 gap-1.5 text-left">${rows}</div>
            ${legacyBest > 0 ? `<div class="mt-2 text-amber-200 text-xs font-black">🔥 Bästa streak någonsin: ${legacyBest} hinder i rad</div>` : ''}
        </div>`;
}

export function runnerGo(mode, liveSetup = null) {
    playSound('correct');
    document.getElementById('runner-live-lobby')?.remove();
    document.getElementById('runner-live-result')?.remove();
    document.getElementById('runner-live-wait')?.remove();
    document.getElementById('runner-menu').classList.add('hidden');
    document.getElementById('runner-game').classList.remove('hidden');
    const canvas = document.getElementById('runner-canvas');
    R = {
        mode, canvas, ctx: canvas.getContext('2d'),
        w: 900, h: 420,
        speed: 2.3, dist: 0, t: 0,
        hearts: 5, streak: 0, best: 0, cleared: 0, resolved: 0, hits: 0, spawnIndex: 0, miniSeed: Math.floor(Math.random() * 1e9),
        level: 1, inLevel: 0, need: 4, levelBannerT: 0, adapt: 0.55,
        recordMeters: (loadRunnerHighscores()[hsKey(mode)] || {}).meters || 0, recordBeaten: false,
        choiceMode: !liveSetup && localStorage.getItem('runnerInputMode') === 'choice',
        obstacles: [], particles: [], birds: [], birdTimer: 120, rockets: [], fireworkShow: null, lastHeartSpawn: -9, flames: [],
        clouds: Array.from({ length: 5 }, (_, i) => ({ x: i * 220 + Math.random() * 100, y: 30 + Math.random() * 80, s: 0.6 + Math.random() * 0.7 })),
        playerY: 0, jumpT: -1, stumbleT: 0, recoverT: 0, px: 170, dash: null,
        typed: '', feedback: null, over: false, shakeT: 0,
        live: liveSetup ? {
            seed: liveSetup.seed,
            difficulty: liveSetup.difficulty,
            myName: liveSetup.myName,
            oppName: liveSetup.oppName,
            score: 0,
            meOut: false,
            finished: false,
            opp: { score: 0, hearts: 5, cleared: 0, resolved: 0, out: false, dropped: false, x: 170, hopT: -1 }
        } : null
    };
    if (R.live && runnerLive?.pendingOppState) applyRunnerOpponentState(runnerLive.pendingOppState);
    spawnObstacle(700);
    // Variabel tidsstegning: en tick per frame med dt = verklig tid i
    // 60Hz-enheter, och draw varje frame. Resultatet är den bästa av alla
    // världar: exakt verklig fart på ALLA frekvenser (30fps strömsparläge,
    // 60fps standard, 120Hz ProMotion) OCH full mjukhet — varje frame
    // renderar nytt läge, inga kvantiserade steg. dt capas vid 4 (66ms)
    // så en flikväxling aldrig ger en catch-up-kavalkad.
    const TICK_MS = 1000 / 60;
    let lastFrameT = 0;
    const gen = ++runnerLoopGen;
    const loop = (now) => {
        if (!R || gen !== runnerLoopGen) return;
        const t = now || performance.now();
        if (!lastFrameT) lastFrameT = t;
        const delta = Math.min(66, t - lastFrameT);
        lastFrameT = t;
        const dt = delta / TICK_MS;
        if (dt > 0) {
            tick(dt);
            draw();
        }
        R.raf = requestAnimationFrame(loop);
    };
    // fokusera siffertangenterna
    renderNumpad();
    loop();
}

function spawnObstacle(x) {
    const kinds = ['log', 'rock', 'bush'];
    let q, kind;
    const idx = R.spawnIndex++;
    const seed = R.live ? R.live.seed : R.miniSeed;
    const block = Math.floor(idx / MINI_BLOCK);
    const mini = isMiniIdx(idx, seed);
    // i livelopp finns inga rush-stjärnor alls: rushen förvrider tiden
    // och demoleringen hoppar över hinder, vilket gör spelarnas
    // upplevelse osynkad. Slot 6 i turboblocken blir ett vanligt hinder.
    const star = !R.live && isStarIdx(idx, seed);
    // en bruten sträcka lämnar stjärnan "död" — den driver förbi
    // grå och svarslös som en påminnelse om chansen som försvann
    const broken = !!(R.brokenTurbo && R.brokenTurbo[block]);
    if (R.live) {
        // Liveloppet måste ge exakt samma hinder-serie hos båda spelarna.
        // Därför seedas varje hinder utifrån sin ordning — inte av spelarens
        // adaptiva svårighet, som annars skulle dra iväg åt olika håll.
        const rand = mulberry32((R.live.seed + idx * 1009 + 17) >>> 0);
        // positionsnivån växer 1 steg per 5 hinder — lite mjukare än förut,
        // eftersom varje nivå numera har ett eget, märkbart tak
        const posLevel = 1 + Math.floor(idx / 5);
        if (star) q = genQuestion(R.mode, Math.max(1, posLevel - 1), 0.8, R.live.difficulty, rand);
        else if (mini) q = genMiniQuestion(R.mode, rand, posLevel);
        else q = genQuestion(R.mode, posLevel, 1, R.live.difficulty, rand);
        // liveloppet: hjärtchansen måste seedas den med — annars skulle
        // spelarna få olika hinder-serier. Turboplatserna är seriens
        // egendom — där kommer aldrig hjärtan.
        kind = star ? 'star'
            : mini ? kinds[Math.floor(rand() * kinds.length)]
            // Inga flygande hjärtan i livelopp: överlevnad ska vara ren
            // färdighet, inte vem som hinner fånga extra liv. Racen blir
            // tätare och rättvisare — man kraschar när man kraschar.
            // heller inga fristående stjärnor i live — tidsförvridningen
            // skulle synka isär spelarna. Men dödskallar finns här:
            // seedade, så båda möter samma fällor på samma platser.
            // Uppmärksamhet är en del av racet — dock inte direkt i
            // starten: de första tio hindren är rena.
            : (() => {
                const kr = rand();
                if (idx >= 10 && kr < 0.07) return 'skull';
                return kinds[Math.floor(rand() * kinds.length)];
            })();
    } else {
        const rand = Math.random;
        if (star) q = genQuestion(R.mode, Math.max(1, R.level - 2), R.adapt * 0.8);
        else if (mini) q = genMiniQuestion(R.mode, rand, R.level);
        else q = genQuestion(R.mode, R.level, R.adapt);
        // solo: större chans när det går risigt — bounce-back-möjligheten
        // dyker upp just då den behövs som mest
        const heartChance = R.hearts <= 2 ? 0.38 : (R.hearts < 5 ? 0.2 : 0.12);
        // hjärtan får aldrig ligga tätt: minst fyra hinder mellan
        // hjärtspawnerna, annars klumpar de ihop sig till rena
        // räddningspatruller. Chansen ovan bestämmer om platsen
        // utnyttjas — avståndet bestämmer om den får finnas.
        const heartGapOk = idx - R.lastHeartSpawn >= 4;
        // solo-stjärnor kan också dyka upp fristående, precis som
        // hjärtan — ren bonuschans med samma regel: ett försök,
        // sen är den borta. Lägre chans än hjärtan eftersom rushen
        // är ett kraftfullare byte.
        // dödskallarna kommer inte förrän nivå 3 — nybörjaren ska
        // först lära sig att svara, sedan lära sig att ibland låta bli.
        // De håller sig glesa: minst fem hinder mellan skallarna.
        const skullGapOk = idx - (R.lastSkullSpawn ?? -9) >= 5;
        const skullOk = R.level >= 3 && skullGapOk;
        kind = star ? 'star'
            : mini ? kinds[Math.floor(Math.random() * kinds.length)]
            : (heartGapOk && Math.random() < heartChance) ? 'heart'
            : Math.random() < 0.07 ? 'star'
            : (skullOk && Math.random() < 0.09) ? 'skull'
            : kinds[Math.floor(Math.random() * kinds.length)];
        if (kind === 'skull') R.lastSkullSpawn = idx;
        if (kind === 'heart') R.lastHeartSpawn = idx;
    }
    // turbosträckans första mini förtjänar en liten annons i feedbacken
    if (mini && idx - block * MINI_BLOCK === MINI_SLOTS[0]) {
        R.feedback = R.live
            ? { text: '⚡ Turbosträcka — tre snabba hinder!', life: 90, color: '#f59e0b' }
            : { text: '⚡ Turbosträcka — klara alla tre för rushstjärnan!', life: 90, color: '#f59e0b' };
    }
    if (star) {
        R.obstacles.push({ x: x ?? R.w + 100, q, answered: broken, w: 84, h: 74, kind: 'star', star: true, streakStar: true, dead: broken, block, bobT: Math.random() * 6, ...(R.choiceMode ? { options: genOptions(q, Math.random) } : {}) });
        return;
    }
    if (kind === 'skull') {
        q = genSkullQuestion(R.live ? mulberry32((R.live.seed + idx * 1009 + 77) >>> 0) : Math.random);
        R.obstacles.push({ x: x ?? R.w + 100, q, answered: false, w: 84, h: 74, kind: 'skull', skull: true, block, bobT: Math.random() * 6, ...(R.choiceMode ? { options: genOptions(q, Math.random) } : {}) });
        return;
    }
    const dims = mini ? { w: 56, h: 46 } : { w: 84, h: 74 };
    R.obstacles.push({ x: x ?? R.w + 100, q, answered: false, ...dims, kind, mini, block, bobT: Math.random() * 6, ...(R.choiceMode ? { options: genOptions(q, Math.random) } : {}) });
}
// dt = förfluten tid i 60Hz-frame-enheter (1.0 = en gammaldags tick).
// Alla positions- och timersteg skalas med dt, så spelet flyter i
// skärmens egen frekvens — 30fps strömsparläge, 60fps standard och
// 120Hz ProMotion ger samma verkliga fart men olika mjukhet.
// ez() omvandlar per-tick-utjämningar till framerate-korrekta: vid
// dt=1 exakt som förut, vid andra dt matematiskt motsvarande.
function tick(dt = 1) {
    if (R.over) return;
    R.t += dt;
    const ez = (r) => 1 - Math.pow(1 - r, dt);

    // Farten speglar flowet: en långsam basramp med framsteget, plus en
    // flowbonus som växer med streaken. Missar man — kollision eller fel
    // svar — nollställs streaken och därmed bonusen: världen saktar in,
    // hindren kommer glesare i realtid och eleven får andrum att komma
    // tillbaka. Farten glider mjukt mot målet istället för att hoppa,
    // så inbromsningen känns som att räven reser sig efter snubbeln.
    const base = 2.3 + Math.min(1.0, R.cleared * 0.04);
    const flowBonus = Math.min(1.4, R.streak * 0.14);
    let target = base + flowBonus;
    // snubbeldippen: efter en kollision sjunker farten mot drygt halva
    // normala och hämtar sig linjärt över ~2.7 sekunder — rampen upp
    // blir tydlig och nästa hinder anländer i lugnare tempo medan
    // eleven samlar sig. Zonen av proximal utveckling, i fartform.
    if (R.recoverT > 0) {
        const rec = 1 - R.recoverT / 160; // 0 vid smällen → 1 när återhämtad
        // botten djupnar per staplad miss: 55% → 46% → 38% som mest —
        // en miss är en snubbel, flera i rad är ett verkligt behov av ro
        const floorScale = Math.max(0.38, 0.55 - ((R.dip || 1) - 1) * 0.085);
        target *= floorScale + (1 - floorScale) * rec;
    }
    R.speed += (target - R.speed) * ez(0.08);
    // slow-mo: obesvarat hinder nära? ge eleven tid att tänka — världen saktar in
    const px0 = 170;
    const nearest = R.obstacles.find(o => !o.answered);
    const nearDist = nearest ? nearest.x - px0 : 9999;
    let speedScale = 1;
    // i livelopp finns ingen slow-motion alls — tiden ska vara densamma
    // för båda spelarna, annars blir jämförelsen meningslös
    if (!R.live && nearest && nearDist < 340 && nearDist > -90 && !R.over) {
        const t = Math.max(0, Math.min(1, (nearDist + 90) / 430));
        speedScale = 0.55 + 0.45 * t; // glider mjukt 0.55 → 1.0
        // "sista chansen"-zonen: de sista 130 pixlarna kryper världen —
        // farten halveras gradvis ner mot ~27% precis vid hindret, så
        // eleven hinner få in ett svar på mållinjen
        if (nearDist < 130) {
            const ct = Math.max(0, nearDist / 130); // 0 vid hindret, 1 vid zonens kant
            speedScale *= 0.5 + 0.5 * ct;
        }
    }
    // 🎬 bullet time: ett obesvarat HOTFULLT hinder inom den innersta
    // zonen (~105px) triggar zoom mot duellen — världen nästan fryser
    // och frågetexten växer sig större precis när den måste läsas.
    // Hjärtan/stjärnor trigar aldrig: de är bonusar, inte hot.
    const threat = R.obstacles.find(o => !o.answered && !o.dashTarget && o.kind !== 'heart' && o.kind !== 'star' && o.kind !== 'skull');
    const threatDist = threat ? threat.x - px0 : 9999;
    const wantZoom = !R.live && !R.rush && !R.over && threat && threatDist < 105 && threatDist > -55;
    R.zoomT = Math.max(0, Math.min(1, (R.zoomT || 0) + (wantZoom ? 0.09 : -0.14) * dt));
    if (threat) R.zoomFx = (px0 + threat.x) / 2;
    // zoomens timestop multiplicerar slow-motion ytterligare — i full
    // zoom kryper världen fram i ~12% av normalfart
    if (R.zoomT > 0) speedScale *= 1 - R.zoomT * 0.6;
    // rushen: inget slowmo — full fart rakt fram, tre gånger snabbare
    if (R.rush) speedScale = 1;
    const slowmo = speedScale < 0.98 && !R.rush;
    const eff = R.speed * speedScale * (R.rush ? 3 : 1);
    R.slowmo = slowmo;
    R.dist += eff * dt;
    // rekordjakten: passera personbästat firas direkt — målet som
    // drev löpningen är uppnått mitt i den, inte bara vid game over
    if (!R.live && !R.recordBeaten && R.recordMeters > 0 && runnerMeters(R.dist) > R.recordMeters) {
        R.recordBeaten = true;
        R.feedback = { text: '🏆 NYTT REKORD — du springer dig förbi ditt bästa jag!', life: 100, color: '#f59e0b' };
        burst(R.px + 30, 250, '#fbbf24', 18);
        playSound('fanfare');
    }
    if (R.rush) {
        R.rush.dist -= eff * dt;
        // gnistspår i rävens kölvatten under rushen
        if (Math.random() < dt) R.particles.push({
            x: R.px - 10, y: 300 + Math.random() * 50,
            vx: -3 - Math.random() * 3, vy: -1 + Math.random() * 2,
            life: 14 + Math.random() * 10, color: '#fbbf24', r: 2 + Math.random() * 2
        });
        // fartlinjer som zipsar förbi — rushkänslan lever i periferin
        if (Math.random() < 0.5 * dt) {
            R.particles.push({
                x: R.w + 30, y: 40 + Math.random() * 330,
                vx: -(14 + Math.random() * 10), vy: 0,
                life: 20 + Math.random() * 14, color: 'rgba(255,255,255,0.75)', r: 1.5, streak: 26 + Math.random() * 30
            });
        }
        // mikroskakning — världen vibrerar av farten
        R.shakeT = Math.max(R.shakeT, 1.6);
        if (R.rush.dist <= 0) {
            R.rush = null;
            // landa aldrig mitt i ett hinder! Rushens sista svep tar
            // allt inom reaktionszonen framför räven — närmaste hinder
            // man möter ligger alltid utanför slowmo-gränsen, så det
            // finns tid att läsa frågan innan den är framme.
            const pxEnd = R.px;
            for (const o of R.obstacles) {
                if (!o.answered && o.kind !== 'heart' && o.kind !== 'star' && o.kind !== 'skull' && o.x > pxEnd - 20 && o.x < pxEnd + 460) {
                    demolish(o);
                }
            }
            R.flashT = Math.max(R.flashT, 8); // ett sista gyllene bloss
            R.feedback = { text: '💨 Rushen är över — tillbaka till tempot!', life: 60, color: '#f59e0b' };
        }
    }
    R.stride = (R.stride || 0) + eff * 0.07 * dt;
    for (const c of R.clouds) { c.x -= eff * 0.15 * dt; if (c.x < -120) c.x = R.w + 120; }
    // fåglar — liv i skyn
    R.birdTimer -= dt;
    if (R.birdTimer <= 0) {
        R.birds.push({ x: R.w + 40, y: 50 + Math.random() * 130, spd: 1.6 + Math.random() * 1.4, flap: Math.random() * 6 });
        R.birdTimer = 400 + Math.random() * 500;
    }
    for (const b of R.birds) { b.x -= b.spd * dt; b.flap += 0.15 * dt; }
    R.birds = R.birds.filter(b => b.x > -40);
    if (R.live) tickRunnerOpponent(dt);
    if (R.levelBannerT > 0) R.levelBannerT -= dt;
    if (R.recoverT > 0) R.recoverT -= dt;
    if (R.choiceMode && answerTarget() !== R._choiceFor) renderNumpad();
    // ingen paus vid nivåkiftet — firandet händer i bakgrunden medan
    // räven springer vidare. Flödet är själva belöningen i en runner.
    for (const o of R.obstacles) o.x -= eff * dt;
    // spawn nästa hinder
    const last = R.obstacles[R.obstacles.length - 1];
    let gap = Math.max(380, 560 - R.cleared * 8);
    // turbosträcka: tät avfyrling — hindren kommer i snabb följd så
    // räven hoppar i rask takt. Kort gap både när förra var en mini
    // och när nästa i kön är en mini (sträckans in- och utgång).
    const seed = R.live ? R.live.seed : R.miniSeed;
    if ((last && last.mini) || isMiniIdx(R.spawnIndex, seed) || isStarIdx(R.spawnIndex, seed)) gap = 235;
    // hindren fortsätter spawnas under rushen — hela poängen är ju
    // demoleringsruschen: det ska finnas saker att plöja igenom!
    if (!last || last.x < R.w - gap) spawnObstacle();
    // kollision?
    const px = R.px;
    for (const o of R.obstacles) {
        if (o.kind === 'heart' || o.kind === 'star' || o.kind === 'skull') {
            // flygande objekt kan aldrig kollidera — missar man dem
            // svävar de bara vidare upp i skyn
            if (!o.answered && o.x < px - 90) {
                o.answered = true;
                o.flyAway = true;
                // skallen är det enda objekt man VILL missa — att låta
                // den passera är själva färdigheten, så det bekräftas
                R.feedback = o.kind === 'skull'
                    ? { text: '😮‍💨 Skallen flög förbi — du lurades inte!', life: 60, color: '#059669' }
                    : o.kind === 'star'
                    ? { text: '💨 Rushstjärnan flög förbi…', life: 55, color: '#94a3b8' }
                    : { text: '💨 Hjärtat flög förbi…', life: 55, color: '#94a3b8' };
            }
        } else if (!o.answered && !o.dashTarget && o.x < px + 40 && o.x > px - 90 && !R.rush) {
            // träff! fel svar eller inget svar alls
            hitObstacle(o, false);
            // en missad mini kostar ETT hjärta — sen sprängs resten av
            // sträckan barmhärtigt, så man aldrig kan torska tre liv
            // i snabb följd. Men rushstjärnan är då förstörd den med.
            if (o.mini) breakTurbo(o.block);
        } else if (R.rush && !o.answered && o.kind !== 'heart' && o.kind !== 'star' && o.kind !== 'skull' && o.x < px + 60) {
            demolish(o); // rushen spränger allt i vägen
        }
        // fångat hjärta sugs mot räven och ploppar i en hjärtexplosion
        if (o.magnet) {
            o.x += (px - o.x) * ez(0.16);
            o.yOff = (o.yOff || 0) + (302 - (255 + (o.yOff || 0))) * ez(0.16);
            if (Math.abs(px - o.x) < 26) {
                o.gone = true;
                burst(px, 290, '#f43f5e', 16);
                burst(px + 14, 270, '#fda4af', 10);
                playSound('heart');
            }
        }
        if (o.flyAway) {
            o.yOff = (o.yOff || 0) - 2.2 * dt;
            o.fade = (o.fade ?? 1) - 0.025 * dt;
            if (o.fade <= 0) o.gone = true;
        }
    }
    R.obstacles = R.obstacles.filter(o => o.x > -140 && !o.gone);
    // dash-sekvensen: spring fram → hoppa över → glid tillbaka
    if (R.dash) {
        const d = R.dash;
        if (d.phase === 'run') {
            R.px += 7 * dt; // sprint!
            const targetX = Math.max(d.o.x, R.px);
            if (R.px >= d.o.x - 26 || d.o.x <= R.px + 10) {
                d.phase = 'jump';
                R.jumpT = 0;
            }
        } else if (d.phase === 'jump') {
            R.px += 2.5 * dt; // fortsatt fart i luften
            d.jumpT = (d.jumpT || 0) + dt;
            if (!d.shattered && d.jumpT > 14) {
                // mitthöjd över hindret — DÅ sprängs det!
                d.shattered = true;
                burst(d.o.x + 40, 310, '#fbbf24', 18);
                playSound('pop');
                d.o.gone = true;
            }
            if (d.jumpT >= 43) d.phase = 'return';
        } else if (d.phase === 'return') {
            R.px -= 4.5 * dt;
            if (R.px <= 170) { R.px = 170; R.dash = null; }
        }
    }
    for (const p of R.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.25 * dt; p.life -= dt; }
    R.particles = R.particles.filter(p => p.life > 0);
    // fyrverkerier vid nivåklarat — raketerna stiger från horisonten
    // och brister i gnistregn. Antalet växer med nivån: ju längre
    // man kommer, desto större fest.
    if (R.fireworkShow && R.fireworkShow.left > 0) {
        R.fireworkShow.timer -= dt;
        if (R.fireworkShow.timer <= 0) {
            const colors = ['#fbbf24', '#f472b6', '#4ade80', '#38bdf8', '#a78bfa'];
            R.rockets.push({
                x: R.w * 0.15 + Math.random() * R.w * 0.7, y: 340,
                vy: -(6.5 + Math.random() * 2.2), fuse: 26 + Math.random() * 14,
                color: colors[Math.floor(Math.random() * colors.length)]
            });
            R.fireworkShow.left -= 1;
            R.fireworkShow.timer = 7 + Math.random() * 8;
        }
    }
    for (const rk of R.rockets) {
        rk.y += rk.vy * dt; rk.vy += 0.12 * dt; rk.fuse -= dt;
        if (rk.fuse <= 0 || rk.vy > -1) {
            burst(rk.x, rk.y, rk.color, 16 + Math.min(14, R.level * 2));
            burst(rk.x, rk.y, '#ffffff', 5);
            rk.dead = true;
        }
    }
    R.rockets = R.rockets.filter(rk => !rk.dead);
    // 🔥 on fire! Flammor reser sig ur räven när kombon brinner —
    // tier 1 (streak 3): sparsamma lågor, tier 2 (5): stadig eld,
    // tier 3 (8+): dånande inferno med flygande gnister. Flammorna
    // dras bakåt av farten, precis som en riktig eld i medvind.
    if (R.streak >= 3) {
        const tier = R.streak >= 8 ? 3 : R.streak >= 5 ? 2 : 1;
        const every = tier === 3 ? 1 : tier === 2 ? 2 : 4;
        R.flameAcc = (R.flameAcc || 0) + dt;
        if (R.flameAcc >= every && R.flames.length < 130) {
            R.flameAcc -= every;
            // rävens faktiska höjd — inklusive hoppkurvan, så elden
            // följer med upp i luften istället för att stanna kvar på marken
            let py = 372 - Math.abs(Math.sin(R.stride || 0)) * 7;
            if (R.jumpT >= 0) py = 372 - Math.sin((R.jumpT / 44) * Math.PI) * 130;
            R.flames.push({
                x: R.px - 18 + Math.random() * 36,
                y: py - 14 - Math.random() * 34,
                vx: -(0.4 + Math.random() * 1.2) - R.speed * 0.25, // elden släpar efter i farten
                vy: -(1.6 + Math.random() * 1.8 + tier * 0.5),
                life: 0, maxLife: 24 + Math.random() * 16 + tier * 5,
                r: (5 + Math.random() * 5) * (0.75 + tier * 0.35),
                seed: Math.random() * 10
            });
        }
        // inferno: extra gnistor som yr iväg uppåt
        R.sparkAcc = (R.sparkAcc || 0) + dt;
        if (tier === 3 && R.sparkAcc >= 4) {
            R.sparkAcc -= 4;
            R.particles.push({
                x: R.px - 10 + Math.random() * 25, y: 320 - Math.random() * 40,
                vx: -1 + Math.random() * 2, vy: -(2.5 + Math.random() * 2.5),
                life: 22 + Math.random() * 14, color: Math.random() < 0.5 ? '#fbbf24' : '#f97316',
                r: 1 + Math.random() * 1.8
            });
        }
    }
    // flammornas livscykel: stig, fladdra, svalna
    for (const f of R.flames) {
        f.life += dt;
        f.x += (f.vx + Math.sin(f.life * 0.4 + f.seed) * 0.7) * dt; // fladder
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.985, dt); // stigningen mattas
    }
    R.flames = R.flames.filter(f => f.life < f.maxLife);
    if (R.jumpT >= 0) { R.jumpT += dt; if (R.jumpT > 44) R.jumpT = -1; }
    if (R.stumbleT > 0) R.stumbleT -= dt;
    if (R.shakeT > 0) R.shakeT -= dt;
    if (R.feedback && R.feedback.life > 0) R.feedback.life -= dt;
}

function hitObstacle(o, wasWrong) {
    o.answered = true;
    R.hearts -= 1;
    R.streak = 0;
    if (!R.live) R.adapt = Math.max(0.4, R.adapt * 0.68); // adaptivt: nästa frågor blir märkbart enklare
    R.resolved += 1;
    R.hits += 1;
    R.stumbleT = 30;
    // staplade dipp: varje ny miss utan ett rätt svar emellan fördjupar
    // inbromsningen — men aldrig under golvet, spelet ska inte frysa
    R.dip = Math.min(3, (R.dip || 0) + 1);
    R.recoverT = 160; // snubbeldippen — djup andhämtning efter träffen
    R.shakeT = 18;
    R.typed = '';
    renderNumpad();
    playSound('wrong');
    R.feedback = { text: `🙈 ${o.q.text} = ${o.q.answer}!`, life: 90, color: '#dc2626' };
    burst(210, 300, '#94a3b8', 14);
    o.gone = true;
    sendRunnerState();
    if (R.hearts <= 0) gameOver();
}

// sträckan sprängs: kvarvarande minis och rushstjärnan i blocket
// smallas synligt — men utan att kosta något mer än själva chansen
function breakTurbo(block) {
    if (block == null) return;
    R.brokenTurbo = R.brokenTurbo || {};
    R.brokenTurbo[block] = true;
    for (const other of R.obstacles) {
        if (other.block === block && !other.answered && (other.mini || other.streakStar)) {
            other.answered = true;
            other.gone = true;
            burst(other.x, other.kind === 'star' ? 255 : 320, '#fbbf24', 10);
            burst(other.x + 12, other.kind === 'star' ? 265 : 330, '#94a3b8', 6);
        }
    }
    R.feedback = { text: '💨 Turbosträckan bröts — stjärnan försvann!', life: 80, color: '#d97706' };
}

function clearObstacle(o) {
    o.answered = true;
    o.clearedByDash = true;
    R.dip = 0; // ett rätt svar bryter miss-serien — dippen får inte fördjupas mer
    // avskrivna svar (visade efter tre misslyckanden) är streak-neutrala:
    // de bygger ingen kombo men straffar inte heller — igenkänning är
    // inte behärskning, men det är heller inte misslyckande
    if (!o.answerShown) R.streak += 1;
    R.cleared += 1;
    R.resolved += 1;
    if (!R.live) R.adapt = Math.min(1.6, R.adapt * 1.06);
    R.best = Math.max(R.best, R.streak);
    R.typed = '';
    renderNumpad();
    // kombon eskalerar i tonhöjd — varje steg i rad låter lite högre,
    // som en stigande ackordsekvens man själv bygger upp
    playSound('correct', Math.min(1.45, 1 + R.streak * 0.045));
    let praise = ['Kanon!', 'Snyggt!', 'Flygande!', 'Klockrent!', 'Blixtsnabbt!'][Math.floor(Math.random() * 5)];
    // kombotrappans trösklar: glöd vid 3, eld vid 5, inferno vid 8 —
    // varje tröskel passeras exakt en gång och förtjänar egen fanfar
    const tierUp = { 3: '🔥 Kombon är igång — glöd!', 5: '🔥🔥 Fem i rad — nu brinner det!', 8: '🔥🔥🔥 INFERNO! Åtta i rad!' }[R.streak];
    if (tierUp) praise = tierUp;
    if (o.kind === 'heart') {
        // inget hinder att hoppa över — hjärtat dras magnetiskt till
        // räven istället, och läker ett slag (eller ger extrapoäng)
        o.magnet = true;
        const healed = R.hearts < 5;
        R.hearts = Math.min(5, R.hearts + 1);
        praise = healed ? `❤️ +1 hjärta — ${praise.toLowerCase()}` : `❤️ Fulla hjärtan — extrabonus!`;
    } else if (o.kind === 'star') {
        // ⭐ rushen! räven stormar framåt i 45 meter — hinderfritt
        // stråk där allt i vägen sprängs barmhärtigt åt sidan.
        // Ingen dash: rushen är själva belöningen.
        o.gone = true;
        burst(o.x, 255, '#fbbf24', 24);
        burst(o.x + 16, 240, '#fde68a', 14);
        R.rush = { dist: 1600 }; // 1600px = 80 meter — en ordentlig demolition-rus
        R.flashT = 14; // blixt av guld när rushen tar av
        praise = `🌟 RUSH! Full fart — ${praise.toLowerCase()}`;
        playSound('rush');
    } else {
        // räven skyndar sig fram mot hindret och hoppar över det!
        R.dash = { phase: 'run', o };
        o.dashTarget = true;
    }
    if (R.live) {
        // Tidigt svar ger lite mer, streak ger mest — men allt är positivt
        // förstärkande. Krascher kostar hjärtan, inte minuspoäng.
        const distance = Math.max(0, o.x - R.px);
        const speedBonus = Math.max(0, Math.min(5, Math.floor((distance + 40) / 110)));
        const streakBonus = Math.min(10, Math.max(0, R.streak - 1) * 2);
        const points = 10 + speedBonus + streakBonus;
        R.live.score += points;
        praise += ` +${points}p`;
        // passerade jag just motståndarens slutresultat? Då är racet över!
        if (runnerBattleDecided()) endRunnerBattleEarly();
    }
    R.feedback = { text: praise, life: 50, color: '#059669' };
    R.inLevel += 1;
    // nivåsystemet är solokällets — i livelopp är progressionen
    // positionsbaserad och hjärtrefill skulle bryta principen att
    // man kraschar när man kraschar
    if (!R.live && R.inLevel >= R.need) {
        // nivå klarad! 🎉 — firas med fyrverkerier över horisonten
        // medan spelet rullar vidare, inte med en paus
        R.level += 1;
        R.inLevel = 0;
        R.need = Math.min(9, 3 + R.level);
        R.hearts = Math.min(5, R.hearts + 1); // ett hjärta tillbaka som belöning
        R.levelBannerT = 85;
        R.fireworkShow = { left: Math.min(4 + R.level, 12), timer: 2 };
        playSound('fanfare');
    }
    sendRunnerState();

}

// rushen spränger hinder ur vägen — i liveloppet ger sprängda hinder
// baspoäng (utan fart-/streakbonus: ingen skicklighet visades per
// hinder, men stjärnfrågan var ju själva provet). Annars skulle
// rushen paradoxalt kosta poäng i ett läge där poängen avgör —
// en belöning får inte vara en fälla.
function demolish(o) {
    o.answered = true;
    o.gone = true;
    burst(o.x, 310, '#fbbf24', 12);
    burst(o.x + 14, 300, '#94a3b8', 8);
    if (R.live) {
        R.live.score += 10;
        sendRunnerState();
    }
}

function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 3.5;
        R.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 24 + Math.random() * 18, color, r: 2 + Math.random() * 3.5 });
    }
}

function gameOver() {
    R.over = true;
    playSound('fanfare');
    if (R.live) { runnerBattleOut(); return; }
    const mode = MODES[R.mode] || MODES.add;
    const result = {
        meters: runnerMeters(R.dist),
        level: R.level,
        cleared: R.cleared,
        streak: R.best,
        difficulty: state.difficulty || 'easy',
        date: new Date().toISOString()
    };
    const highscore = saveRunnerHighscore(R.mode, result);
    const prev = Number(localStorage.getItem('runnerBest') || 0);
    if (R.best > prev) localStorage.setItem('runnerBest', String(R.best));
    const stars = Math.min(8, Math.floor(R.cleared / 3) + (R.best >= 5 ? 1 : 0));
    if (stars > 0) addReward(stars);
    const recordLine = highscore.isRecord
        ? `<div class="text-amber-300 font-black text-lg mt-2">🏆 ${highscore.previous ? 'Nytt rekord' : 'Ditt första rekord'} i ${mode.label}!${highscore.previous ? ` Förra: ${highscore.previous.meters} m • nivå ${highscore.previous.level}` : ''}</div>`
        : highscore.record
            ? `<div class="text-sky-100/90 font-bold mt-2">Rekord i ${mode.label}: ${highscore.record.meters} m • nivå ${highscore.record.level}</div>`
            : '';
    const endedRun = R;
    setTimeout(() => {
        if (R !== endedRun) return;
        document.getElementById('runner-gameover').classList.remove('hidden');
        document.getElementById('runner-go-stats').innerHTML =
            `<div class="text-sky-200 font-bold mb-1">${mode.icon} ${mode.label} • du nådde nivå ${result.level}!</div><div class="text-5xl font-black text-white mb-1">${result.meters}<span class="text-2xl"> m</span></div>
             <div class="text-amber-200 font-bold mb-2">meter sprunna • ${result.cleared} hinder klarade!</div>
             <div class="text-white/90 font-bold">🔥 bästa streak: ${result.streak}${result.streak > prev && result.streak >= 3 ? ' — nytt streakrekord!' : ''}</div>
             ${recordLine}
             ${stars > 0 ? `<div class="text-amber-300 font-black text-xl mt-2">+${stars} ⭐ till butiken!</div>` : ''}`;
    }, 600);
}

export function runnerAgain() {
    if (R?.live) return;
    document.getElementById('runner-gameover').classList.add('hidden');
    runnerGo(R?.mode || 'add');
}

export function runnerMenu() {
    if (runnerLive) runnerLiveCleanup(true);
    document.getElementById('runner-live-result')?.remove();
    document.getElementById('runner-live-wait')?.remove();
    document.getElementById('runner-live-lobby')?.remove();
    document.getElementById('runner-gameover').classList.add('hidden');
    if (R) { cancelAnimationFrame(R.raf); R = null; }
    showRunnerMenu();
}


/* =============================================================
   LIVE-RACE — poänglopp via PeerJS, samma hinder-serie hos båda
============================================================== */

function mulberry32(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
}

function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// explicit ICE-config: PeerJS standard-config innehåller deras fria
// TURN-relä, men den ersätts helt om man skickar in en egen config —
// därför måste den med här. TURN är sista utvägen när direktanslutning
// inte går (vissa skolnätverk blockerar enhet-till-enhet-trafik).
const RUNNER_ICE_CONFIG = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'turn:0.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
    ],
    sdpSemantics: 'unified-plan',
};

function loadRunnerPeerJs() {
    if (peerJsReady) return peerJsReady;
    peerJsReady = new Promise((resolve, reject) => {
        if (window.Peer) { resolve(); return; }
        const sc = document.createElement('script');
        sc.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
        sc.onload = () => resolve();
        sc.onerror = () => { peerJsReady = null; reject(new Error('peerjs load failed')); };
        document.head.appendChild(sc);
    });
    return peerJsReady;
}

function makeRunnerRoomCode() {
    const alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 4; i++) c += alpha[Math.floor(Math.random() * alpha.length)];
    return c;
}

function runnerLiveShell(inner) {
    document.getElementById('runner-live-lobby')?.remove();
    const ov = document.createElement('div');
    ov.id = 'runner-live-lobby';
    ov.className = 'fixed inset-0 z-[88] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs';
    ov.innerHTML = `<div class="bg-white rounded-3xl border-4 border-amber-400 shadow-2xl p-6 max-w-sm w-full text-center max-h-[92vh] overflow-y-auto">${inner}</div>`;
    document.body.appendChild(ov);
    return ov;
}

function runnerLiveStatus(html) {
    const el = document.getElementById('runner-live-status');
    if (el) el.innerHTML = html;
}

function showRunnerLiveError(msg) {
    runnerLiveStatus(`<span class="text-rose-600">⚠️ ${esc(msg)}</span><br><span class="text-slate-500 text-xs">Live-läget använder WebRTC. Om skolans nätverk blockerar det går tyvärr inte rummet att nå.</span>`);
}

export function openRunnerLiveLobby() {
    playSound('click');
    if (document.getElementById('runner-live-lobby') && runnerLive) runnerLiveCleanup(true);
    runnerLiveShell(`
        <div class="text-5xl mb-1">⚡</div>
        <h2 class="font-display font-bold text-2xl text-slate-900">Mattelöparen live</h2>
        <p class="text-sm text-slate-600 mt-2">Spring samtidigt mot en kompis! Båda får samma hinder. Rätt svar ger poäng — tidiga svar och streak ger extra. Kraschar den ena vinner den andra så fort hen ligger före i poäng!</p>
        <div class="grid grid-cols-2 gap-2 mt-4">
            <button onclick="hostRunnerLive()" class="btn-3d bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900 font-bold px-3 py-3 rounded-xl">📡 Skapa rum</button>
            <button onclick="joinRunnerLive()" class="btn-3d bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 font-bold px-3 py-3 rounded-xl">🔗 Gå med</button>
        </div>
        <button onclick="closeRunnerLiveLobby()" class="mt-3 text-sm font-bold text-slate-500 hover:text-slate-700">Avbryt</button>`);
}

export function closeRunnerLiveLobby() {
    if (runnerLive) runnerLiveCleanup(true);
    document.getElementById('runner-live-lobby')?.remove();
    playSound('click');
}

export function hostRunnerLive() {
    playSound('click');
    window.__runnerLiveModeChoice = window.__runnerLiveModeChoice || 'mix';
    runnerLiveShell(`
        <div class="text-5xl mb-1">📡</div>
        <h2 class="font-display font-bold text-2xl text-slate-900">Skapa live-rum</h2>
        <input id="runner-live-name" maxlength="16" placeholder="Ditt namn..." class="mt-3 w-full text-center font-bold text-lg border-2 border-sky-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-sky-400">
        <div class="text-left text-xs font-extrabold uppercase tracking-wide text-slate-500 mt-3 mb-1.5">Matteområde</div>
        <div class="grid grid-cols-2 gap-1.5">
            ${Object.entries(MODES).map(([key, m]) => `
                <button onclick="pickRunnerLiveMode('${key}')" data-runner-live-mode="${key}" class="runner-live-mode-btn text-xs font-bold px-2 py-2 rounded-xl border-2 ${key === window.__runnerLiveModeChoice ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white text-slate-600 hover:border-amber-200'}">${m.icon} ${m.label}</button>
            `).join('')}
        </div>
        <button onclick="createRunnerLiveRoom()" class="btn-3d w-full mt-4 bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">Skapa rum</button>
        <div id="runner-live-status" class="mt-3 text-sm font-bold text-slate-600"></div>
        <button onclick="openRunnerLiveLobby()" class="mt-2 text-sm font-bold text-slate-500 hover:text-slate-700">Tillbaka</button>`);
    setTimeout(() => document.getElementById('runner-live-name')?.focus(), 100);
}

export function pickRunnerLiveMode(key) {
    if (!MODES[key]) return;
    window.__runnerLiveModeChoice = key;
    playSound('click');
    document.querySelectorAll('.runner-live-mode-btn').forEach(btn => {
        const active = btn.dataset.runnerLiveMode === key;
        btn.className = 'runner-live-mode-btn text-xs font-bold px-2 py-2 rounded-xl border-2 ' + (active
            ? 'border-amber-400 bg-amber-50 text-amber-900'
            : 'border-slate-200 bg-white text-slate-600 hover:border-amber-200');
    });
}

export function joinRunnerLive() {
    playSound('click');
    runnerLiveShell(`
        <div class="text-5xl mb-1">🔗</div>
        <h2 class="font-display font-bold text-2xl text-slate-900">Gå med i live-race</h2>
        <input id="runner-live-name" maxlength="16" placeholder="Ditt namn..." class="mt-3 w-full text-center font-bold text-lg border-2 border-emerald-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-emerald-400">
        <input id="runner-live-code" maxlength="4" placeholder="KOD" class="mt-2 w-full text-center font-display font-extrabold text-2xl tracking-[0.3em] uppercase border-2 border-emerald-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-emerald-400">
        <button onclick="connectRunnerLiveRoom()" class="btn-3d w-full mt-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">Anslut</button>
        <div id="runner-live-status" class="mt-3 text-sm font-bold text-slate-600"></div>
        <button onclick="openRunnerLiveLobby()" class="mt-2 text-sm font-bold text-slate-500 hover:text-slate-700">Tillbaka</button>`);
    setTimeout(() => document.getElementById('runner-live-name')?.focus(), 100);
}

function runnerLiveCleanup(sendBye = false) {
    if (!runnerLive) return;
    if (sendBye) {
        try { runnerLive.conn?.open && runnerLive.conn.send({ type: 'bye' }); } catch (e) {}
    }
    stopRunnerHeartbeat();
    try { runnerLive.conn?.close(); } catch (e) {}
    try { runnerLive.peer?.destroy(); } catch (e) {}
    runnerLive = null;
}

export async function createRunnerLiveRoom() {
    const name = (document.getElementById('runner-live-name')?.value || '').trim() || 'Värden';
    runnerLiveStatus('Kopplar upp...');
    try {
        await loadRunnerPeerJs();
    } catch (e) {
        showRunnerLiveError('Kunde inte ladda spelbiblioteket');
        return;
    }
    const code = makeRunnerRoomCode();
    runnerLiveCleanup(false);
    runnerLive = { isHost: true, code, myName: name, oppName: '', pendingOppState: null, dropHandled: false };
    try {
        runnerLive.peer = new Peer('matteaventyr-runner-live-' + code, { debug: 0, config: RUNNER_ICE_CONFIG });
    } catch (e) {
        showRunnerLiveError('WebRTC stöds inte i den här webbläsaren');
        return;
    }
    runnerLive.peer.on('open', () => {
        runnerLiveStatus(`
            <div class="bg-sky-50 border-2 border-sky-300 rounded-2xl p-3">
                <div class="text-xs text-slate-500 font-bold">Rumskod — ropa ut eller skriv på tavlan:</div>
                <div class="font-display font-extrabold text-4xl tracking-[0.3em] text-sky-700 my-1">${code}</div>
                <div class="text-xs text-slate-500">Väntar på motspelare...</div>
            </div>`);
    });
    runnerLive.peer.on('connection', (conn) => {
        runnerLive.conn = conn;
        conn.on('data', handleRunnerLiveMessage);
        conn.on('close', () => markRunnerOpponentDropped());
    });
    runnerLive.peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
            try { runnerLive.peer?.destroy(); } catch (e) {}
            createRunnerLiveRoomRetry(name);
        } else {
            showRunnerLiveError('Anslutningsfel: ' + err.type);
        }
    });
}

function createRunnerLiveRoomRetry(name) {
    const input = document.getElementById('runner-live-name');
    if (input) input.value = name;
    createRunnerLiveRoom();
}

export async function connectRunnerLiveRoom() {
    const name = (document.getElementById('runner-live-name')?.value || '').trim() || 'Gästen';
    const code = (document.getElementById('runner-live-code')?.value || '').trim().toUpperCase();
    if (code.length !== 4) { showRunnerLiveError('Skriv in den fyrsiffriga koden'); return; }
    runnerLiveStatus('Kopplar upp...');
    try {
        await loadRunnerPeerJs();
    } catch (e) {
        showRunnerLiveError('Kunde inte ladda spelbiblioteket');
        return;
    }
    runnerLiveCleanup(false);
    runnerLive = { isHost: false, code, myName: name, oppName: '', pendingOppState: null, dropHandled: false };
    try {
        runnerLive.peer = new Peer({ debug: 0, config: RUNNER_ICE_CONFIG });
    } catch (e) {
        showRunnerLiveError('WebRTC stöds inte');
        return;
    }
    runnerLive.peer.on('open', () => {
        const conn = runnerLive.peer.connect('matteaventyr-runner-live-' + code, { reliable: true });
        runnerLive.conn = conn;
        conn.on('open', () => {
            conn.send({ type: 'join', name, v: window.__runnerAppV || '?' });
            document.querySelectorAll('#runner-live-lobby input, #runner-live-lobby button').forEach(el => {
                if (el.textContent === 'Tillbaka' || el.textContent === 'Avbryt') return;
                if (el.tagName === 'INPUT') el.disabled = true;
                else el.classList.add('hidden');
            });
            runnerLiveStatus('<span class="text-emerald-700">✅ Ansluten!</span> Väntar på att värden startar...<br><span class="text-xs font-semibold text-slate-400">Håll appen öppen och skärmen tänd! 📱</span>');
        });
        conn.on('data', handleRunnerLiveMessage);
        conn.on('close', () => markRunnerOpponentDropped());
        setTimeout(() => {
            if (runnerLive && !runnerLive.oppName) {
                showRunnerLiveError('Inget svar från rummet. Stämmer koden — och är båda på samma wifi? Vissa nätverk blockerar direktanslutning mellan enheter; prova då att låta den andra enheten skapa rummet istället.');
            }
        }, 9000);
    });
    runnerLive.peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') showRunnerLiveError('Hittar inget rum med den koden — stämmer den?');
        else showRunnerLiveError('Anslutningsfel: ' + err.type);
    });
}

function runnerLiveSend(msg) {
    try {
        if (runnerLive?.conn?.open) {
            runnerLive.conn.send(msg);
            return true;
        }
    } catch (e) {}
    return false;
}

function startRunnerHeartbeat() {
    stopRunnerHeartbeat();
    runnerLive.lastPong = performance.now();
    runnerLive.hbTimer = setInterval(() => {
        if (!runnerLive) return stopRunnerHeartbeat();
        runnerLiveSend({ type: 'ping' });
        if (performance.now() - runnerLive.lastPong > 12000) markRunnerOpponentDropped();
    }, 3000);
}

function stopRunnerHeartbeat() {
    if (runnerLive?.hbTimer) clearInterval(runnerLive.hbTimer);
    if (runnerLive?.startRetryTimer) clearInterval(runnerLive.startRetryTimer);
    if (runnerLive?.outRetryTimer) clearInterval(runnerLive.outRetryTimer);
    if (runnerLive) {
        runnerLive.hbTimer = null;
        runnerLive.startRetryTimer = null;
        runnerLive.outRetryTimer = null;
    }
}

function handleRunnerLiveMessage(msg) {
    if (!runnerLive || !msg) return;
    if (msg.type === 'ping') { runnerLiveSend({ type: 'pong' }); return; }
    if (msg.type === 'pong') { runnerLive.lastPong = performance.now(); return; }
    if (msg.type === 'ready') {
        if (runnerLive.startRetryTimer) {
            clearInterval(runnerLive.startRetryTimer);
            runnerLive.startRetryTimer = null;
        }
        if (runnerLive.waitingReadyRace) {
            runnerLive.race = runnerLive.waitingReadyRace;
            runnerLive.waitingReadyRace = null;
            document.getElementById('runner-live-lobby')?.remove();
            beginRunnerLiveRace();
        }
        return;
    }
    if (msg.type === 'outack') {
        if (runnerLive.outRetryTimer) {
            clearInterval(runnerLive.outRetryTimer);
            runnerLive.outRetryTimer = null;
        }
        return;
    }
    if (msg.type === 'join' && runnerLive.isHost) {
        runnerLive.oppName = String(msg.name || 'Gästen').slice(0, 16);
        runnerLive.oppV = String(msg.v || '?');
        runnerLiveSend({ type: 'welcome', name: runnerLive.myName, v: window.__runnerAppV || '?' });
        startRunnerHeartbeat();
        // versionskoll: olika versioner ger olika hinder-serier — då är
        // racet meningslöst. Säg det tydligt istället för att låtsas.
        if (runnerLive.oppV !== '?' && window.__runnerAppV && runnerLive.oppV !== window.__runnerAppV) {
            runnerLiveStatus(`<span class="text-rose-600">⚠️ Ni kör olika versioner av spelet (${esc(window.__runnerAppV)} / ${esc(runnerLive.oppV)}) — då blir banorna olika!</span><br><span class="text-slate-600 text-xs font-bold">Båda måste ladda om appen så ni får senaste versionen, sen skapa rummet igen.</span>`);
            playSound('wrong');
            return;
        }
        runnerLiveStatus(`
            <div class="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-3">
                <strong>${esc(runnerLive.oppName)}</strong> har anslutit! 🎉
            </div>
            <button onclick="launchRunnerLiveRace()" class="btn-3d w-full mt-3 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">⚡ Starta loppet!</button>`);
        playSound('correct');
    }
    if (msg.type === 'welcome' && !runnerLive.isHost) {
        runnerLive.oppName = String(msg.name || 'Värden').slice(0, 16);
        runnerLive.oppV = String(msg.v || '?');
        startRunnerHeartbeat();
        if (runnerLive.oppV !== '?' && window.__runnerAppV && runnerLive.oppV !== window.__runnerAppV) {
            runnerLiveStatus(`<span class="text-rose-600">⚠️ Ni kör olika versioner av spelet (${esc(window.__runnerAppV)} / ${esc(runnerLive.oppV)}) — då blir banorna olika!</span><br><span class="text-slate-600 text-xs font-bold">Båda måste ladda om appen så ni får senaste versionen, sen försök igen.</span>`);
            playSound('wrong');
            return;
        }
        runnerLiveStatus(`Spelar mot <strong>${esc(runnerLive.oppName)}</strong> — väntar på start...<br><span class="text-xs font-semibold text-slate-400">Håll appen öppen och skärmen tänd! 📱</span>`);
    }
    if (msg.type === 'start') {
        runnerLiveSend({ type: 'ready' });
        setTimeout(() => runnerLiveSend({ type: 'ready' }), 300);
        setTimeout(() => runnerLiveSend({ type: 'ready' }), 700);
        if (runnerLive.race) return;
        runnerLive.race = {
            seed: Number(msg.seed) >>> 0,
            mode: MODES[msg.mode] ? msg.mode : 'mix',
            difficulty: ['easy', 'medium', 'hard'].includes(msg.difficulty) ? msg.difficulty : 'easy'
        };
        document.getElementById('runner-live-lobby')?.remove();
        beginRunnerLiveRace();
    }
    if (msg.type === 'state') applyRunnerOpponentState(msg);
    if (msg.type === 'out') {
        runnerLiveSend({ type: 'outack' });
        applyRunnerOpponentOut(msg);
    }
    if (msg.type === 'bye') markRunnerOpponentDropped();
}

function markRunnerOpponentDropped() {
    if (!runnerLive || runnerLive.dropHandled) return;
    runnerLive.dropHandled = true;
    if (R?.live) {
        R.live.opp.dropped = true;
        if (!R.live.finished) {
            R.feedback = { text: '📡 Motståndaren tappade kontakten', life: 110, color: '#64748b' };
            if (R.live.meOut) finishRunnerBattle(true);
        }
    } else {
        showRunnerLiveError('Motspelaren kopplade ner');
    }
}

export function launchRunnerLiveRace() {
    if (!runnerLive?.conn) return;
    const race = {
        seed: Math.floor(Math.random() * 1e9),
        mode: window.__runnerLiveModeChoice || 'mix',
        difficulty: ['easy', 'medium', 'hard'].includes(state.difficulty) ? state.difficulty : 'easy'
    };
    const startMsg = { type: 'start', ...race };
    runnerLiveSend(startMsg);
    let tries = 0;
    runnerLive.startRetryTimer = setInterval(() => {
        if (!runnerLive || runnerLive.startRetryTimer === null) return;
        if (++tries > 20 || !runnerLiveSend(startMsg)) {
            clearInterval(runnerLive.startRetryTimer);
            runnerLive.startRetryTimer = null;
        }
    }, 800);
    runnerLive.waitingReadyRace = race;
    runnerLiveStatus('<span class="text-sky-700">⏳ Startar — väntar på att gästen svarar...</span>');
    setTimeout(() => {
        if (runnerLive?.waitingReadyRace) {
            console.warn('runner-live: inget ready-kvitto, startar ändå');
            runnerLive.race = runnerLive.waitingReadyRace;
            runnerLive.waitingReadyRace = null;
            document.getElementById('runner-live-lobby')?.remove();
            beginRunnerLiveRace();
        }
    }, 5000);
}

function beginRunnerLiveRace() {
    const race = runnerLive?.race;
    if (!race) return;
    runnerCountdownThen(() => {
        runnerGo(race.mode, {
            seed: race.seed,
            difficulty: race.difficulty,
            myName: runnerLive?.myName || 'Du',
            oppName: runnerLive?.oppName || 'Motståndare'
        });
    });
}

function runnerCountdownThen(fn) {
    document.getElementById('runner-countdown')?.remove();
    const ov = document.createElement('div');
    ov.id = 'runner-countdown';
    ov.className = 'fixed inset-0 z-[96] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm';
    document.body.appendChild(ov);
    let n = 3;
    const tickCountdown = () => {
        if (n < 0) { ov.remove(); fn(); return; }
        ov.innerHTML = `<div class="font-display font-extrabold text-8xl text-white drop-shadow-lg animate-pop-in">${n > 0 ? n : '🦊 SPRING!'}</div>`;
        playSound('click');
        n -= 1;
        setTimeout(tickCountdown, n < 0 ? 650 : 800);
    };
    tickCountdown();
}

function applyRunnerOpponentState(msg) {
    if (!runnerLive) return;
    if (!R?.live) {
        runnerLive.pendingOppState = msg;
        return;
    }
    const opp = R.live.opp;
    const prevResolved = opp.resolved || 0;
    opp.score = Math.max(0, Number(msg.score) || 0);
    opp.hearts = clamp(Number(msg.hearts) || 0, 0, 5);
    opp.cleared = Math.max(0, Number(msg.cleared) || 0);
    opp.resolved = Math.max(0, Number(msg.resolved) || 0);
    if (opp.resolved > prevResolved) opp.hopT = 0;
    const waitScore = document.getElementById('runner-live-wait-opp');
    if (waitScore) waitScore.textContent = `⚡ ${R.live.oppName}: ${opp.score}p just nu`;
    runnerLive.pendingOppState = null;
}

function sendRunnerState() {
    if (!runnerLive?.conn?.open || !R?.live || R.live.finished) return false;
    return runnerLiveSend({
        type: 'state',
        score: R.live.score,
        hearts: R.hearts,
        cleared: R.cleared,
        resolved: R.resolved
    });
}

function applyRunnerOpponentOut(msg) {
    const final = {
        score: Math.max(0, Number(msg.score) || 0),
        cleared: Math.max(0, Number(msg.cleared) || 0),
        resolved: Math.max(0, Number(msg.resolved) || 0),
        hits: Math.max(0, Number(msg.hits) || 0)
    };
    if (!R?.live) return;
    const opp = R.live.opp;
    Object.assign(opp, final, { out: true, final });
    if (!R.live.meOut && !R.live.finished) {
        // berätta vad som krävs: antingen är segern redan din, eller
        // så vet du exakt vad du jagar
        const ahead = runnerBattleDecided();
        R.feedback = ahead
            ? { text: `🏁 ${R.live.oppName} kraschade — du leder!`, life: 110, color: '#f59e0b' }
            : { text: `🏁 ${R.live.oppName} kraschade på ${final.score}p — passera det för att vinna!`, life: 140, color: '#0369a1' };
        if (ahead) { endRunnerBattleEarly(); return; }
    }
    if (R.live.meOut && !R.live.finished) finishRunnerBattle(false);
}

function sendRunnerOut() {
    if (!runnerLive || !R?.live) return;
    const final = {
        score: R.live.score,
        cleared: R.cleared,
        resolved: R.resolved,
        hits: R.hits
    };
    R.live.myFinal = final;
    runnerLiveSend({ type: 'out', ...final });
    let tries = 0;
    if (runnerLive.outRetryTimer) clearInterval(runnerLive.outRetryTimer);
    runnerLive.outRetryTimer = setInterval(() => {
        if (!runnerLive || runnerLive.outRetryTimer === null) return;
        if (++tries > 15 || !runnerLiveSend({ type: 'out', ...final })) {
            clearInterval(runnerLive.outRetryTimer);
            runnerLive.outRetryTimer = null;
        }
    }, 1000);
}

// är segern matematiskt avgjord? Motståndaren är ute med ett slutligt
// resultat — om jag redan ligger före det (eller före på tiebreak) finns
// inget kvar att spela om. Då ska racet avslutas direkt, inte fortsätta
// i meningslöshet tills jag råkar krascha.
function runnerBattleDecided() {
    const b = R?.live;
    if (!b || b.meOut || b.finished || !b.opp.out || !b.opp.final) return false;
    return b.score > b.opp.final.score
        || (b.score === b.opp.final.score && R.cleared > b.opp.final.cleared);
}

function endRunnerBattleEarly() {
    const b = R.live;
    if (b.meOut || b.finished) return;
    b.meOut = true;
    R.over = true;
    sendRunnerOut();
    R.feedback = { text: '🏆 Du ligger före — segern är din!', life: 130, color: '#f59e0b' };
    playSound('fanfare');
    burst(R.px + 30, 250, '#fbbf24', 18);
    setTimeout(() => finishRunnerBattle(false), 1000);
}

function runnerBattleOut() {
    const b = R.live;
    b.meOut = true;
    sendRunnerOut();
    if (b.opp.out || b.opp.dropped) {
        setTimeout(() => finishRunnerBattle(b.opp.dropped), 600);
        return;
    }
    setTimeout(() => {
        if (!R?.live || R.live.finished) return;
        document.getElementById('runner-live-wait')?.remove();
        const ov = document.createElement('div');
        ov.id = 'runner-live-wait';
        ov.className = 'fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-xs';
        ov.innerHTML = `
            <div class="bg-white rounded-3xl border-4 border-amber-400 shadow-2xl p-6 max-w-sm w-full text-center">
                <div class="text-5xl mb-1">🏁</div>
                <h2 class="font-display font-bold text-xl text-slate-900">Du kraschade med ${b.score} poäng!</h2>
                <p class="text-sm text-slate-600 mt-2">${esc(b.oppName)} springer fortfarande...<br>Högst poäng när båda är ute vinner!</p>
                <div id="runner-live-wait-opp" class="mt-3 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold text-amber-900">⚡ ${esc(b.oppName)}: ${b.opp.score}p just nu</div>
                <button onclick="runnerMenu()" class="mt-4 text-sm font-bold text-slate-500 hover:text-slate-700">Avsluta loppet</button>
            </div>`;
        document.body.appendChild(ov);
    }, 650);
}

function finishRunnerBattle(dropped = false) {
    const b = R?.live;
    if (!b || b.finished) return;
    b.finished = true;
    R.over = true;
    document.getElementById('runner-live-wait')?.remove();
    document.getElementById('runner-live-result')?.remove();

    const oppFinal = b.opp.final || null;
    const oppScore = oppFinal ? oppFinal.score : b.opp.score;
    const oppCleared = oppFinal ? oppFinal.cleared : b.opp.cleared;
    const myScore = b.score;
    const tie = myScore === oppScore && R.cleared === oppCleared;
    const won = dropped && !oppFinal ? true
        : !tie && (myScore > oppScore || (myScore === oppScore && R.cleared > oppCleared));
    const stars = tie ? 2 : won ? 4 : 1;
    if (!b.rewarded) {
        b.rewarded = true;
        addReward(stars);
    }
    if (runnerLive) runnerLiveCleanup(false);

    const title = dropped && !oppFinal ? 'Motståndaren kopplade ner' : tie ? 'Oavgjort!' : won ? 'Du vann!' : `${b.oppName} vann!`;
    const icon = dropped && !oppFinal ? '📡' : tie ? '🤝' : won ? '🏆' : '💪';
    const ov = document.createElement('div');
    ov.id = 'runner-live-result';
    ov.className = 'fixed inset-0 z-[92] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 ${won ? 'border-amber-400' : 'border-sky-400'} shadow-2xl p-6 max-w-md w-full text-center">
            <div class="text-5xl mb-1">${icon}</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">${esc(title)}</h2>
            <div class="mt-3 space-y-1.5 text-left">
                <div class="flex justify-between bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold text-sm"><span>🦊 ${esc(b.myName)} (du)</span><span>${myScore}p • ${R.cleared} hinder</span></div>
                <div class="flex justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-sm"><span>⚡ ${esc(b.oppName)}</span><span>${oppScore}p • ${oppCleared} hinder</span></div>
            </div>
            <div class="text-amber-500 font-black text-lg mt-3">+${stars} ⭐ till butiken!</div>
            <div class="flex gap-2.5 mt-4">
                <button onclick="runnerMenu()" class="btn-3d flex-1 bg-gradient-to-r from-amber-400 to-orange-500 text-white font-display font-bold px-4 py-3 rounded-2xl">Till menyn</button>
                <button onclick="closeRunner()" class="btn-3d flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold px-4 py-3 rounded-2xl">Stäng</button>
            </div>
        </div>`;
    document.body.appendChild(ov);
    playSound(won ? 'correct' : 'click');
}

function tickRunnerOpponent(dt = 1) {
    const opp = R.live.opp;
    const rel = clamp((opp.resolved || 0) - R.resolved, -2.2, 5.2);
    const targetX = 170 + rel * 78;
    if (!opp.started) {
        opp.x = targetX;
        opp.started = true;
    } else {
        opp.x += (targetX - opp.x) * (1 - Math.pow(0.92, dt));
    }
    if (opp.hopT >= 0) {
        opp.hopT += dt;
        if (opp.hopT > 34) opp.hopT = -1;
    }
}

function drawRunnerOpponent() {
    const { ctx, w } = R;
    const b = R.live;
    const opp = b.opp;
    const laneY = 315;
    ctx.save();
    // avlägsen parallellbana — den visar relativ position, inte exakt nätverkstid
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 12]);
    ctx.beginPath();
    ctx.moveTo(26, laneY + 15);
    ctx.lineTo(w - 26, laneY + 15);
    ctx.stroke();
    ctx.setLineDash([]);

    const bob = Math.abs(Math.sin(R.t * 0.16)) * 4;
    const hop = opp.hopT >= 0 ? Math.sin((opp.hopT / 34) * Math.PI) * 52 : 0;
    const x = clamp(opp.x, 52, w - 52);
    const y = laneY - bob - hop;
    ctx.globalAlpha = opp.dropped ? 0.3 : opp.out ? 0.5 : 0.82;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y - 9, 27, 0, 7);
    ctx.fill();
    ctx.font = '43px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#292524';
    ctx.fillText('🦊', x, y + 7);
    ctx.globalAlpha = 1;

    const label = `${String(b.oppName || 'Motståndare').slice(0, 10)} • ${opp.score}p`;
    ctx.font = '800 15px system-ui';
    const labelW = Math.max(86, ctx.measureText(label).width + 18);
    ctx.fillStyle = opp.out ? 'rgba(100, 116, 139, 0.9)' : 'rgba(2, 132, 199, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x - labelW / 2, y - 57, labelW, 24, 12);
    ctx.fill();
    ctx.fillStyle = 'white';
    ctx.fillText(label, x, y - 40);
    if (opp.out || opp.dropped) {
        ctx.font = '900 13px system-ui';
        ctx.fillStyle = '#475569';
        ctx.fillText(opp.dropped ? 'tappade kontakten' : 'ute — slutpoäng låst', x, y + 31);
    }
    ctx.restore();
}

function drawRunnerLiveScoreboard() {
    const { ctx, w } = R;
    const b = R.live;
    const opp = b.opp;
    ctx.save();
    const boxW = 380;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(w / 2 - boxW / 2, 9, boxW, 38, 18);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '900 20px system-ui';
    ctx.fillStyle = '#0f172a';
    const oppState = opp.dropped ? '📡' : opp.out ? '🏁' : '⚡';
    ctx.fillText(`${String(b.myName).slice(0, 8)} ${b.score}p  ⚔️  ${oppState} ${String(b.oppName).slice(0, 8)} ${opp.score}p`, w / 2, 35);
    ctx.restore();
}


/* ---------- input ---------- */

// närmaste obesvarade hinder som väntar på svar — samma urval som
// submitAnswer, så knapparna alltid speglar det hindret man möter
function answerTarget() {
    return R ? R.obstacles.find(o => !o.answered) : null;
}

export function renderNumpad() {
    const el = document.getElementById('runner-numpad');
    if (!el || !R) return;
    if (R.choiceMode) {
        // alternativläget: fyra stora plausibla val. Ett fel tryck är
        // en miss — annars skulle man kunna trycka på alla fyra.
        const o = answerTarget();
        R._choiceFor = o || null;
        if (!o || !o.options) {
            // inget hinder just nu — men layouten får INTE kollapsa,
            // då hoppar hela spelytan vertikalt vid varje hindermellanrum.
            // Osynliga platshållarknappar håller exakt samma höjd.
            el.innerHTML = `
                <div class="text-sky-100 font-bold text-center text-sm mb-1.5">&nbsp;</div>
                <div class="runner-choice-keys" style="visibility:hidden" aria-hidden="true">
                    ${[0, 0, 0, 0].map(() => `<button class="runner-key runner-choice-key" tabindex="-1">0</button>`).join('')}
                </div>`;
            return;
        }
        el.innerHTML = `
            <div class="text-sky-100 font-bold text-center text-sm mb-1.5">Välj rätt svar — fel tryck kostar ett hjärta!</div>
            <div class="runner-choice-keys">
                ${o.options.map((v, i) => `<button onclick="runnerPick(${i})" class="runner-key runner-choice-key">${v}</button>`).join('')}
            </div>`;
        return;
    }
    el.innerHTML = `
        <div class="runner-typed">${R.typed || '&nbsp;'}</div>
        <div class="runner-keys">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button onclick="runnerKey(${n})" class="runner-key">${n}</button>`).join('')}
            <button onclick="runnerKey('back')" class="runner-key runner-key-fn">⌫</button>
            <button onclick="runnerKey(0)" class="runner-key">0</button>
            <button onclick="runnerKey('go')" class="runner-key runner-key-go">➜</button>
        </div>`;
}

// 🔲 alternativlägets inmatning. Rätt val = som ett rätt svar. Fel
// val = en miss med kraschkonsekvens direkt — elimineringsmetoden
// är död, varje tryck måste vara genomtänkt.
export function runnerPick(i) {
    if (!R || R.over || !R.choiceMode) return;
    const o = answerTarget();
    if (!o || !o.options) return;
    // dödskallen biter oavsett vilket alternativ man trycker på
    if (o.kind === 'skull') { biteSkull(o); return; }
    if (o.options[i] === o.q.answer) clearObstacle(o);
    else hitObstacle(o, true);
}

export function runnerKey(k) {
    if (!R || R.over) return;
    if (k === 'back') R.typed = R.typed.slice(0, -1);
    else if (k === 'go') submitAnswer();
    else if (R.typed.length < 4) R.typed += String(k);
    renderNumpad();
    if (k !== 'go') playSound('click');
}

function biteSkull(o) {
    // bettet är en riktig miss: hjärta bort, streak bruten, snubbeldipp.
    // Men feedbacken är skallens egen — eleven ska förstå VAD som hände.
    hitObstacle(o, true);
    R.feedback = { text: '💀 Ajt — skallen bet! Svara ALDRIG på dödskallar!', life: 130, color: '#7c3aed' };
}

function submitAnswer() {
    if (!R.typed) return;
    // hitta närmaste obesvarade hinder
    const o = R.obstacles.find(o => !o.answered);
    if (!o) { R.typed = ''; renderNumpad(); return; }
    // dödskallen biter varje svar — räknat rätt eller fel spelar ingen
    // roll. Att över huvud taget svara på den är fällan.
    if (o.kind === 'skull') { biteSkull(o); return; }
    const val = parseInt(R.typed, 10);
    if (val === o.q.answer) clearObstacle(o);
    else {
        playSound('wrong');
        if (o.kind === 'heart' || o.kind === 'star') {
            // hjärtat och stjärnan tål bara ett försök — annars skulle
            // man kunna spamma gissningar. De krossas, men inget annat
            // straff: man förlorar möjligheten, inte något man hade.
            o.answered = true;
            o.gone = true;
            const isStar = o.kind === 'star';
            burst(o.x, 255 + (o.yOff || 0), isStar ? '#fbbf24' : '#f43f5e', 12);
            burst(o.x, 265 + (o.yOff || 0), '#94a3b8', 8);
            R.feedback = isStar
                ? { text: '💫 Aj — stjärnan krossades!', life: 60, color: '#dc2626' }
                : { text: '💔 Aj — hjärtat krossades!', life: 60, color: '#dc2626' };
        } else {
            o.wrongs = (o.wrongs || 0) + 1;
            if (o.wrongs >= 3) {
                // ställningens sista steg: visa svaret och låt eleven
                // skriva det — igenkänning är också övning, och flödet
                // överlever. Avskrivning bygger ingen streak men
                // förstör den inte heller.
                R.feedback = { text: `👀 ${o.q.text} = ${o.q.answer} — skriv ${o.q.answer} så lär du känna den!`, life: 160, color: '#7c3aed' };
                o.answerShown = true;
            } else if (o.wrongs === 2) {
                R.feedback = { text: makeHint(o.q.text), life: 130, color: '#0369a1' };
            } else {
                R.feedback = { text: '🤔 Inte riktigt — räkna om!', life: 55, color: '#d97706' };
            }
        }
        if (!R.live) R.adapt = Math.max(0.4, R.adapt * 0.9);
        R.typed = '';
        renderNumpad();
        R.shakeT = 10;
    }
}

// tangentbord
document.addEventListener('keydown', (e) => {
    if (!R || R.over || document.getElementById('runner-overlay')?.classList.contains('hidden')) return;
    if (/^[0-9]$/.test(e.key)) runnerKey(Number(e.key));
    else if (e.key === 'Backspace') runnerKey('back');
    else if (e.key === 'Enter') runnerKey('go');
});

/* ---------- rendering ---------- */

// ══ världens dygnscykel ══
// Himlen glider kontinuerligt från dag mot natt allteftersom räven
// springer — varje nyckelram är ett ögonblick i meter, och allt
// interpoleras mjukt mellan dem. Solen sjunker, månen stiger,
// stjärnorna tänds en i taget.
const SKY_KEYS = [
    { m: 0,   top: '#7dd3fc', mid: '#bae6fd', bot: '#e0f2fe', sunY: 62,  sunA: 1, sunCol: '#fde047', moonY: 300, moonA: 0,   starA: 0,    night: 0,    cloud: '#ffffff' },
    { m: 150, top: '#60a5fa', mid: '#93c5fd', bot: '#fde68a', sunY: 115, sunA: 1, sunCol: '#fde047', moonY: 300, moonA: 0,   starA: 0,    night: 0,    cloud: '#fef9c3' },
    { m: 300, top: '#818cf8', mid: '#c084fc', bot: '#fb923c', sunY: 255, sunA: 1, sunCol: '#fb923c', moonY: 290, moonA: 0,   starA: 0.15, night: 0.08, cloud: '#fecdd3' },
    { m: 430, top: '#4c1d95', mid: '#7c3aed', bot: '#f472b6', sunY: 430, sunA: 0, sunCol: '#fb923c', moonY: 180, moonA: 0.7, starA: 0.6,  night: 0.32, cloud: '#94a3b8' },
    { m: 560, top: '#0f172a', mid: '#172554', bot: '#1e3a8a', sunY: 480, sunA: 0, sunCol: '#fb923c', moonY: 74,  moonA: 1,   starA: 1,    night: 0.5,  cloud: '#475569' },
];

function hexRgb(hex) {
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
function lerpColor(a, b, t) {
    const ca = hexRgb(a), cb = hexRgb(b);
    return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}
function skyAt(meters) {
    const keys = SKY_KEYS;
    let i = 0;
    while (i < keys.length - 2 && meters >= keys[i + 1].m) i++;
    const a = keys[i], b = keys[i + 1];
    const t = Math.max(0, Math.min(1, (meters - a.m) / (b.m - a.m)));
    const num = k => a[k] + (b[k] - a[k]) * t;
    return {
        top: lerpColor(a.top, b.top, t), mid: lerpColor(a.mid, b.mid, t), bot: lerpColor(a.bot, b.bot, t),
        cloud: lerpColor(a.cloud, b.cloud, t), sunCol: lerpColor(a.sunCol, b.sunCol, t),
        sunY: num('sunY'), sunA: num('sunA'), moonY: num('moonY'), moonA: num('moonA'),
        starA: num('starA'), night: num('night')
    };
}

function draw() {
    const { ctx, w, h } = R;
    ctx.save();
    if (R.shakeT > 0) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
    // 🎬 bullet-time-zoom: kameran drar in mot duellen mellan räven
    // och hindret. Zoom IN förstör inga kanter — innehållet förstoras
    // så det synliga är en delmängd av canvasen. HUD ligger utanför.
    ctx.save();
    if (R.zoomT > 0.01) {
        const z = 1 + R.zoomT * 0.45;
        const fx = R.zoomFx ?? w / 2, fy = 310;
        ctx.translate(fx, fy);
        ctx.scale(z, z);
        ctx.translate(-fx, -fy);
    }
    // himlen följer dygnscykeln — dagens blått glider mot solnedgång
    // och natt ju längre räven springer
    const dygn = skyAt(R.dist / 20); // dist i pixlar → meter
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, dygn.top);
    sky.addColorStop(0.62, dygn.mid);
    sky.addColorStop(1, dygn.bot);
    ctx.fillStyle = sky;
    ctx.fillRect(-10, -10, w + 20, h + 20);
    // stjärnorna tänds i skymningen — fasta positioner, mjuk twinkle
    if (dygn.starA > 0.02) {
        if (!R.stars) {
            R.stars = [];
            // äkta slump — konstanta steg (i*167 % w, i*89 % 200) lägger
            // stjärnorna på synliga diagonala linjer eftersom x och y
            // växer i samma takt. Slumpen sparas i R.stars så himlen är
            // stabil resten av loppet.
            for (let i = 0; i < 46; i++) {
                R.stars.push({ x: Math.random() * w, y: 14 + Math.random() * 200, r: 1 + Math.random() * 1.2, ph: Math.random() * 20 });
            }
        }
        for (const s of R.stars) {
            const tw = 0.5 + 0.5 * Math.sin(R.t * 0.06 + s.ph);
            ctx.fillStyle = `rgba(254, 249, 195, ${dygn.starA * (0.35 + tw * 0.65)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, 7);
            ctx.fill();
        }
    }
    // solen sjunker mot horisonten och slocknar — samtidigt stiger månen
    if (dygn.sunA > 0.02) {
        ctx.save();
        ctx.globalAlpha = dygn.sunA;
        ctx.fillStyle = dygn.sunCol;
        ctx.shadowColor = dygn.sunCol;
        ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(w - 90, dygn.sunY, 34, 0, 7); ctx.fill();
        ctx.restore();
    }
    if (dygn.moonA > 0.02) {
        ctx.save();
        ctx.globalAlpha = dygn.moonA;
        ctx.fillStyle = '#f1f5f9';
        ctx.shadowColor = '#e2e8f0';
        ctx.shadowBlur = 26;
        ctx.beginPath(); ctx.arc(w - 90, dygn.moonY, 26, 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
        // ett par kratrar för måncharm
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(w - 98, dygn.moonY - 6, 5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(w - 82, dygn.moonY + 8, 4, 0, 7); ctx.fill();
        ctx.restore();
    }
    // moln — tonade efter dygnet: vita i dagsljus, rosa i solnedgång,
    // mörka silhuetter på natten
    ctx.fillStyle = dygn.cloud;
    ctx.globalAlpha = 0.92 - dygn.night * 0.4;
    for (const c of R.clouds) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 42 * c.s, 18 * c.s, 0, 0, 7);
        ctx.ellipse(c.x + 26 * c.s, c.y + 5 * c.s, 30 * c.s, 14 * c.s, 0, 0, 7);
        ctx.ellipse(c.x - 26 * c.s, c.y + 6 * c.s, 26 * c.s, 12 * c.s, 0, 0, 7);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    // fåglar — enkla v-formade streck som flaxar
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 2.5;
    for (const b of R.birds) {
        const flapY = Math.sin(b.flap) * 4;
        ctx.beginPath();
        ctx.moveTo(b.x - 8, b.y);
        ctx.quadraticCurveTo(b.x - 3, b.y - 5 - flapY, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 3, b.y - 5 - flapY, b.x + 8, b.y);
        ctx.stroke();
    }
    // kullar (parallax)
    ctx.fillStyle = '#86efac';
    for (let i = 0; i < 4; i++) {
        const hx = ((i * 330 - (R.dist * 0.3) % 1320) + 1320) % 1320 - 180;
        ctx.beginPath(); ctx.ellipse(hx, 348, 240, 90, 0, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#4ade80';
    for (let i = 0; i < 5; i++) {
        const hx = ((i * 260 - (R.dist * 0.55) % 1300) + 1300) % 1300 - 150;
        ctx.beginPath(); ctx.ellipse(hx, 372, 190, 66, 0, Math.PI, 0); ctx.fill();
    }
    // mark
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(-10, 372, w + 20, h - 372 + 10);
    ctx.fillStyle = '#4d7c0f';
    const period = w + 60;
    for (let i = 0; i < 30; i++) {
        const gx = (((i * 60 - R.dist) % period) + period) % period - 30;
        ctx.fillRect(gx, 380, 5, 12);
    }
    // dekorationer: blommor, svampar och tuvor — fasta platser i världen
    // (pseudo-slumpade utifrån index så samma värld rullar förbi)
    const decoPeriod = w + 200;
    for (let i = 0; i < 14; i++) {
        const seed = (i * 137) % 11;
        const gx = (((i * 173 + seed * 40 - R.dist) % decoPeriod) + decoPeriod) % decoPeriod - 60;
        const gy = 372;
        if (seed % 3 === 0) {
            // blomma
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(gx, gy - 12, 3, 12);
            ctx.fillStyle = ['#f472b6', '#fbbf24', '#a78bfa'][seed % 3];
            for (let p = 0; p < 5; p++) {
                const a = (p / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(gx + 1 + Math.cos(a) * 5, gy - 14 + Math.sin(a) * 5, 3.4, 0, 7);
                ctx.fill();
            }
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath(); ctx.arc(gx + 1, gy - 14, 3, 0, 7); ctx.fill();
        } else if (seed % 3 === 1) {
            // svamp
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(gx, gy - 8, 6, 8);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(gx + 3, gy - 8, 8, Math.PI, 0); ctx.fill();
        } else {
            // grästuva
            ctx.strokeStyle = '#3f6212';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx - 2, gy - 10, gx - 5, gy - 13);
            ctx.moveTo(gx + 3, gy); ctx.quadraticCurveTo(gx + 4, gy - 11, gx + 7, gy - 14);
            ctx.moveTo(gx + 6, gy); ctx.quadraticCurveTo(gx + 8, gy - 8, gx + 11, gy - 10);
            ctx.stroke();
        }
    }
    // natten lägger en mjuk blå dunkel över terrängen — hindren och
    // räven ritas efteråt och stannar knivskarpa även i mörkret
    if (dygn.night > 0.02) {
        ctx.fillStyle = `rgba(15, 23, 42, ${dygn.night})`;
        ctx.fillRect(-10, 250, w + 20, h - 250 + 10);
    }
    // hinder
    for (const o of R.obstacles) drawObstacle(o);
    // livemotståndare på den avlägsna parallellbanan
    if (R.live) drawRunnerOpponent();
    // spelare
    drawPlayer();
    // partiklar
    for (const p of R.particles) {
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.fillStyle = p.color;
        if (p.streak) {
            // fartlinje — utdragen horisontell strimma
            ctx.fillRect(p.x, p.y, p.streak, p.r);
        } else {
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
    // rushatmosfär: gyllene vinjett i kanterna medan rushen pågår,
    // och en kort vit-gul blixt i upptakten
    if (R.rush) {
        const vin = ctx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, h * 0.95);
        vin.addColorStop(0, 'rgba(251, 191, 36, 0)');
        vin.addColorStop(1, 'rgba(251, 191, 36, 0.22)');
        ctx.fillStyle = vin;
        ctx.fillRect(-10, -10, w + 20, h + 20);
    }
    if (R.flashT > 0) {
        ctx.fillStyle = `rgba(254, 243, 199, ${R.flashT / 14 * 0.55})`;
        ctx.fillRect(-10, -10, w + 20, h + 20);
        R.flashT -= 1;
    }
    ctx.restore(); // zoomlagret slut — allt nedanför är orörd skärmrymd
    // filmvinjett under bullet time: kanterna mörknar, blicken dras
    // mot duellen i centrum
    if (R.zoomT > 0.01) {
        const zv = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.92);
        zv.addColorStop(0, 'rgba(15, 23, 42, 0)');
        zv.addColorStop(1, `rgba(15, 23, 42, ${0.34 * R.zoomT})`);
        ctx.fillStyle = zv;
        ctx.fillRect(0, 0, w, h);
    }
    // feedback-text
    if (R.feedback && R.feedback.life > 0) {
        ctx.font = '900 26px system-ui';
        ctx.textAlign = 'center';
        ctx.fillStyle = R.feedback.color;
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 5;
        ctx.strokeText(R.feedback.text, w / 2, 92);
        ctx.fillText(R.feedback.text, w / 2, 92);
    }
    // nivåklarad-hälsning — ett snabbt gyllene meddelande som svävar
    // förbi medan spelet rullar. Fyrverkerierna i himlen bär festen.
    if (R.levelBannerT > 0) {
        const alpha = Math.min(1, R.levelBannerT / 22, (85 - R.levelBannerT) / 14 + 0.35);
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = '900 24px system-ui';
        ctx.strokeStyle = 'rgba(12, 74, 110, 0.85)';
        ctx.lineWidth = 5;
        const msg = `🎉 Nivå ${R.level - 1} klarad — nivå ${R.level} väntar! ❤️+1`;
        ctx.strokeText(msg, w / 2, 120);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(msg, w / 2, 120);
        ctx.globalAlpha = 1;
    }
    // stigande raketer — små glödande prickar med svans
    for (const rk of R.rockets) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = rk.color;
        ctx.beginPath(); ctx.arc(rk.x, rk.y, 2.5, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.4;
        ctx.fillRect(rk.x - 0.75, rk.y + 4, 1.5, 10);
        ctx.globalAlpha = 1;
    }
    // HUD: hjärtan + streak
    ctx.textAlign = 'left';
    ctx.font = '26px system-ui';
    ctx.fillText('❤️'.repeat(Math.max(0, R.hearts)) + '🖤'.repeat(Math.max(0, 5 - R.hearts)), 14, 38);
    ctx.textAlign = 'right';
    ctx.font = '900 22px system-ui';
    ctx.fillStyle = '#0c4a6e';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    const sText = R.live
        ? `${R.resolved} hinder  🔥${R.streak}`
        : `Nivå ${R.level} (${R.inLevel}/${R.need})  🔥${R.streak}`;
    ctx.strokeText(sText, w - 14, 36);
    ctx.fillText(sText, w - 14, 36);
    if (!R.live) {
        ctx.font = '900 15px system-ui';
        const meterText = `${runnerMeters(R.dist)} m`;
        ctx.strokeText(meterText, w - 14, 61);
        ctx.fillText(meterText, w - 14, 61);
        // rekordjakten syns i HUD:en när den är inom räckhåll — ett
        // konkret mål att jaga gör varje meter meningsfull
        if (R.recordMeters > 0 && !R.recordBeaten) {
            const left = R.recordMeters - runnerMeters(R.dist);
            if (left > 0 && left < 120) {
                ctx.font = '800 13px system-ui';
                const chase = `🎯 ${left} m till rekordet!`;
                ctx.strokeText(chase, w - 14, 82);
                ctx.fillStyle = '#b45309';
                ctx.fillText(chase, w - 14, 82);
                ctx.fillStyle = '#0c4a6e';
            }
        }
    }
    if (R.live) drawRunnerLiveScoreboard();
    ctx.restore();
}

function drawObstacle(o) {
    const { ctx } = R;
    const baseY = 372;

    // 💗 flygande hjärta — svävar i hopp-höjd med flaxande vingar,
    // frågan sitter i en liten sky under. Ingen kropp att kollidera
    // med: missar man det flyger det bara förbi.
    if (o.kind === 'heart') {
        const bob = Math.sin(R.t * 0.09 + o.bobT * 60) * 7;
        const hy = 255 + bob + (o.yOff || 0);
        ctx.save();
        ctx.translate(o.x, hy);
        if (o.fade != null) ctx.globalAlpha = Math.max(0, o.fade);
        // slow-mo-glöd även för hjärtat
        if (R.slowmo && !o.answered) {
            ctx.save();
            ctx.shadowColor = 'rgba(244, 63, 94, 0.85)';
            ctx.shadowBlur = 20;
            ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
            ctx.beginPath();
            ctx.arc(0, 0, 44, 0, 7);
            ctx.fill();
            ctx.restore();
        }
        // vingar — två vita ellipser som flaxar i motfas
        const flap = Math.sin(R.t * 0.35 + o.bobT * 30) * 0.55;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * 16, -12);
            ctx.rotate(side * (-0.5 - flap * 0.5));
            ctx.beginPath();
            ctx.ellipse(side * 10, -6, 14, 7, side * -0.4, 0, 7);
            ctx.fill();
            ctx.restore();
        }
        // hjärtat
        ctx.font = '40px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#be123c';
        ctx.fillText('❤️', 0, 14);
        // frågan i en liten sky under hjärtat
        ctx.font = '900 19px system-ui';
        const tw = ctx.measureText(o.q.text).width + 22;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-tw / 2, 24, tw, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.fillText(o.q.text, 0, 46);
        ctx.restore();
        return;
    }

    // ⭐ rushstjärna — svävar i hjärthöjd men utan vingar; istället
    // roterar den sakta och sprakar gyllene. Döda stjärnor (bruten
    // sträcka) driver förbi grå och tysta utan fråga.
    if (o.kind === 'star') {
        const bob = Math.sin(R.t * 0.09 + o.bobT * 60) * 7;
        const sy = 250 + bob + (o.yOff || 0);
        ctx.save();
        ctx.translate(o.x, sy);
        if (o.fade != null) ctx.globalAlpha = Math.max(0, o.fade);
        if (o.dead) ctx.globalAlpha = (o.fade != null ? Math.max(0, o.fade) : 1) * 0.45;
        // glöd — guld för levande stjärnor
        if (!o.dead) {
            ctx.save();
            ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
            ctx.shadowBlur = 24;
            ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
            ctx.beginPath();
            ctx.arc(0, 0, 42 + Math.sin(R.t * 0.12) * 4, 0, 7);
            ctx.fill();
            ctx.restore();
        }
        // långsam stolt rotation
        ctx.rotate(Math.sin(R.t * 0.05 + o.bobT * 20) * 0.3);
        ctx.font = '42px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(o.dead ? '💫' : '⭐', 0, 15);
        ctx.rotate(-Math.sin(R.t * 0.05 + o.bobT * 20) * 0.3);
        // gnistor runt levande stjärnor
        if (!o.dead) {
            ctx.fillStyle = 'rgba(253, 230, 138, 0.9)';
            for (let i = 0; i < 3; i++) {
                const a = R.t * 0.08 + i * 2.1 + o.bobT * 10;
                const sx = Math.cos(a) * 34, sy2 = Math.sin(a) * 30;
                ctx.beginPath();
                ctx.arc(sx, sy2, 1.6 + Math.sin(R.t * 0.2 + i) * 0.8, 0, 7);
                ctx.fill();
            }
        }
        // frågan i en guldkantad sky under — bara om stjärnan lever
        if (!o.dead) {
            ctx.font = '900 19px system-ui';
            const tw = ctx.measureText(o.q.text).width + 22;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-tw / 2, 24, tw, 30, 15);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1e293b';
            ctx.fillText(o.q.text, 0, 46);
        }
        ctx.restore();
        return;
    }

    // 💀 dödskalle — svävar i hjärthöjd men allt om den skriker FARA:
    // mörk lila aura, fladdermusvingar och en mörk frågebubbla. Den ska
    // vara omöjlig att missta för ett byte — den är ett hot man svarar på.
    if (o.kind === 'skull') {
        const bob = Math.sin(R.t * 0.09 + o.bobT * 60) * 7;
        const sy = 252 + bob + (o.yOff || 0);
        ctx.save();
        ctx.translate(o.x, sy);
        if (o.fade != null) ctx.globalAlpha = Math.max(0, o.fade);
        // mörk pulsande aura — som en varningssignal
        const pulse = 0.7 + Math.sin(R.t * 0.12 + o.bobT * 20) * 0.3;
        ctx.save();
        ctx.shadowColor = 'rgba(124, 58, 237, 0.9)';
        ctx.shadowBlur = 22 * pulse;
        ctx.fillStyle = `rgba(76, 29, 149, ${0.24 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, 7);
        ctx.fill();
        ctx.restore();
        // fladdermusvingar — mörka, i motfas
        const flap = Math.sin(R.t * 0.32 + o.bobT * 30) * 0.5;
        ctx.fillStyle = 'rgba(30, 27, 75, 0.9)';
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * 15, -10);
            ctx.rotate(side * (-0.4 - flap * 0.45));
            ctx.beginPath();
            // trekantigt läderaktigt vingformat med två uddar
            ctx.moveTo(0, 0);
            ctx.lineTo(side * 22, -8);
            ctx.lineTo(side * 16, 2);
            ctx.lineTo(side * 22, 6);
            ctx.lineTo(side * 8, 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        // skallen
        ctx.font = '38px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#292524';
        ctx.fillText('💀', 0, 13);
        // frågan i en mörk bubbla — den ska se lockande-enkel ut men
        // färgen skvallrar: det här är inte en vanlig fråga
        ctx.font = '900 19px system-ui';
        const tw = ctx.measureText(o.q.text).width + 22;
        ctx.fillStyle = 'rgba(30, 27, 75, 0.92)';
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-tw / 2, 24, tw, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e9d5ff';
        ctx.fillText(o.q.text, 0, 46);
        ctx.restore();
        return;
    }

    // stock-liknande stenblock
    ctx.save();
    ctx.translate(o.x, baseY - o.h);
    // slow-mo-glöd: hindret 'väntar in' eleven
    if (R.slowmo && !o.answered) {
        ctx.save();
        ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.roundRect(-4, -4, o.w + 8, o.h + 8, 16);
        ctx.fill();
        ctx.restore();
    }
    // kropp — tre typer: stock, sten, buske
    const kind = o.kind || 'log';
    if (kind === 'rock') {
        // grå sten, lite spetsigare form
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#78716c');
        grad.addColorStop(1, '#44403c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, o.h * 0.14, o.w, o.h * 0.86, [8, 8, 16, 16]);
        ctx.fill();
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(41, 37, 36, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, o.h * 0.45); ctx.lineTo(o.w - 18, o.h * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(20, o.h * 0.75); ctx.lineTo(o.w - 14, o.h * 0.72); ctx.stroke();
    } else if (kind === 'bush') {
        // taggig buske — rundare, grön
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#16a34a');
        grad.addColorStop(1, '#14532d');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, o.h * 0.08, o.w, o.h * 0.92, [22, 22, 10, 10]);
        ctx.fill();
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // bladdetaljer
        ctx.fillStyle = 'rgba(220, 252, 231, 0.25)';
        for (const [bx, by] of [[16, 24], [48, 18], [60, 44], [22, 52]]) {
            ctx.beginPath(); ctx.ellipse(bx, by + 4, 7, 4, -0.5, 0, 7); ctx.fill();
        }
    } else {
        // stock (original)
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#a16207');
        grad.addColorStop(1, '#713f12');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, 0, o.w, o.h, 14);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(8, o.h * 0.3); ctx.lineTo(o.w - 12, o.h * 0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, o.h * 0.7); ctx.lineTo(o.w - 8, o.h * 0.75); ctx.stroke();
    }
    // frågan
    ctx.fillStyle = '#fef3c7';
    ctx.font = `900 ${o.mini ? 16 : 21}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillText(o.q.text, o.w / 2, o.h / 2 + 8);
    ctx.restore();
}

function drawPlayer() {
    const { ctx } = R;
    const px = R.px;
    const baseY = 372;
    let y = baseY, squashX = 1, squashY = 1, rot = 0;
    if (R.jumpT >= 0) {
        // hopparc: upp och ner över ~44 frames
        const t = R.jumpT / 44;
        y = baseY - Math.sin(t * Math.PI) * 130;
        rot = Math.sin(t * Math.PI) * -0.18;
        squashX = 0.92; squashY = 1.1;
    } else if (R.stumbleT > 0) {
        rot = Math.sin(R.stumbleT * 0.9) * 0.22;
        y = baseY + 4;
    } else {
        // springstuds
        y = baseY - Math.abs(Math.sin(R.stride || 0)) * 7;
        squashY = 1 + Math.sin((R.stride || 0) * 2) * 0.045;
        squashX = 1 - Math.sin((R.stride || 0) * 2) * 0.045;
    }
    ctx.save();
    ctx.translate(px, y - 46);
    ctx.rotate(rot);
    ctx.scale(squashX, squashY);
    ctx.font = '64px system-ui';
    ctx.textAlign = 'center';
    // skugga på marken
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    const shadowScale = R.jumpT >= 0 ? 1 - Math.sin((R.jumpT / 44) * Math.PI) * 0.55 : 1;
    ctx.ellipse(px, baseY - 2, 30 * shadowScale, 7 * shadowScale, 0, 0, 7);
    ctx.fill();
    // kombon-auran: glödande ring bakom räven som växer och flammar
    // med streaken — gul glöd vid 3, orange eld vid 5, inferno vid 8+
    if (R.streak >= 3) {
        const tier = R.streak >= 8 ? 3 : R.streak >= 5 ? 2 : 1;
        const pulse = 1 + Math.sin(R.t * 0.18) * 0.08;
        const radius = (34 + tier * 9) * pulse;
        const glow = ctx.createRadialGradient(px, y - 26, 6, px, y - 26, radius);
        const col = tier === 3 ? '249, 115, 22' : tier === 2 ? '251, 191, 36' : '253, 230, 138';
        glow.addColorStop(0, `rgba(${col}, ${0.34 + tier * 0.07})`);
        glow.addColorStop(0.65, `rgba(${col}, ${0.12 + tier * 0.04})`);
        glow.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, y - 26, radius, 0, 7);
        ctx.fill();
    }
    // flammorna — två toner per flamma: mättad orange yttre låga med
    // en hetare gulvit kärna. Normal blending med starka färger —
    // additiv glöd försvinner mot den ljusa himlen. Unga flammor är
    // hetast, åldrande svalnar de till djuprött och dör uppåt.
    if (R.flames.length) {
        for (const f of R.flames) {
            const t = f.life / f.maxLife; // 0 ung → 1 död
            const shrink = 1 - t * 0.7;
            const rr = f.r * shrink;
            if (rr < 0.5) continue;
            let outer, inner;
            if (t < 0.4) { outer = 'rgba(249, 115, 22, 0.75)'; inner = 'rgba(254, 230, 120, 0.85)'; }
            else if (t < 0.75) { outer = 'rgba(234, 88, 12, 0.6)'; inner = 'rgba(251, 160, 50, 0.7)'; }
            else { outer = 'rgba(200, 50, 30, 0.4)'; inner = 'rgba(234, 100, 40, 0.5)'; }
            // yttre lågan — lite avlång uppåt som en riktig flamma
            ctx.fillStyle = outer;
            ctx.beginPath();
            ctx.ellipse(f.x, f.y - rr * 0.35, rr * 0.8, rr * 1.25, 0, 0, 7);
            ctx.fill();
            // den heta kärnan
            ctx.fillStyle = inner;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rr * 0.5, 0, 7);
            ctx.fill();
        }
    }
    ctx.save();
    ctx.translate(px, y - 46);
    ctx.rotate(rot);
    const flip = FLIPPED_CHARS.has(runnerChar()) ? -1 : 1;
    ctx.scale(squashX * flip, squashY);
    ctx.font = '64px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#292524'; // solid — skuggans 18%-fillStyle får inte ärvas
    ctx.fillText(runnerChar(), 0, 20);
    ctx.restore();
}
