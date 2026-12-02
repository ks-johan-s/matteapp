/* =============================================================
   MATTEBATTLE — spöklopp via delbar länk (serverlöst)
   Samma seed → samma 10 frågor för båda spelarna. Utmanarens
   svarstider kodas in i länken; motspelaren ser spöket avancera
   i realtid. Lägst total tid över 10 frågor vinner.
============================================================== */
import { state, playSound } from './core.js';
import { shuffleArray } from './utils.js';
import { setClockSubMode } from './modules/clock.js';

const BATTLE_VIEWS = ['addsub', 'mult', 'div', 'conn', 'seq', 'frac', 'algo', 'combo', 'clock', 'scale', 'length', 'word', 'geo', 'volweight', 'decimal', 'shop', 'chart', 'avg'];
const BATTLE_TOTAL = 10;

// Områden att battla i. Varje område är en lista av moduler som
// frågorna dras ur — små områden repeteras tills det blir 10 frågor.
const BATTLE_TOPICS = {
    mix:     { name: '🎲 Blandat',              views: BATTLE_VIEWS },
    addsub:  { name: '➕ Addition & subtraktion', views: ['addsub', 'algo'] },
    multdiv: { name: '✖️ Gånger & delat',        views: ['mult', 'div', 'conn'] },
    frac:    { name: '🍕 Bråk',                  views: ['frac', 'combo'] },
    decimal: { name: '🔢 Decimaler & pengar',    views: ['decimal', 'shop'] },
    measure: { name: '📏 Mått, tid & geometri',  views: ['clock', 'length', 'volweight', 'geo'] },
    word:    { name: '📖 Textuppgifter',         views: ['word'] },
    data:    { name: '📊 Chans & diagram',       views: ['prob', 'chart', 'avg'] },
};

let battle = null;

// mulberry32 — liten deterministisk slumptalsgenerator
function mulberry32(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function encodeBattle(data) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeBattle(str) {
    try {
        const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(decodeURIComponent(escape(atob(b64))));
    } catch (e) { return null; }
}

export function battleLink(data) {
    return `${location.origin}${location.pathname}#b=${encodeBattle(data)}`;
}

// Seedad generation: exakt samma frågeserie för båda spelarna,
// oavsett hur många felgissningar de gör (RNG återställs direkt
// efter att frågan genererats — feedback-slump påverkar inte).
function gotoBattleQuestion() {
    const orig = Math.random;
    Math.random = mulberry32(battle.seed * 31 + battle.index * 1009 + 7);
    window.navigateTo(battle.order[battle.index]);
    Math.random = orig;
    battle.qStart = performance.now();
}

function fmtTime(tenths) {
    return (tenths / 10).toFixed(1).replace('.', ',') + ' s';
}

function updateBattleHud() {
    if (!battle) return;
    const t = document.getElementById('battle-hud-text');
    if (t) {
        const elapsed = battle.qStart ? Math.floor((performance.now() - battle.startTime) / 100) : 0;
        const done = battle.times.length;
        t.innerHTML = `⚔️ <strong>${battle.name}</strong> • Fråga ${Math.min(battle.index + 1, BATTLE_TOTAL)}/${BATTLE_TOTAL} • ⏱ ${fmtTime(elapsed)}`;
    }
    const myBar = document.getElementById('battle-bar-me');
    if (myBar) myBar.style.width = `${(battle.times.length / BATTLE_TOTAL) * 100}%`;
    // Spöket: interpolera inom pågående fråga utifrån inspelade tider
    if (battle.ghost) {
        const ghostBar = document.getElementById('battle-bar-ghost');
        const ghostLabel = document.getElementById('battle-ghost-status');
        if (ghostBar) {
            const elapsed = performance.now() - battle.startTime; // ms
            let cum = 0, solved = 0, frac = 0;
            for (let i = 0; i < battle.ghost.t.length; i++) {
                const qt = battle.ghost.t[i] * 100;
                if (elapsed >= cum + qt) { cum += qt; solved = i + 1; }
                else { frac = qt > 0 ? Math.max(0, Math.min(1, (elapsed - cum) / qt)) : 0; break; }
            }
            const prog = Math.min(1, (solved + frac) / BATTLE_TOTAL);
            ghostBar.style.width = `${prog * 100}%`;
            if (ghostLabel) {
                const done = elapsed >= battle.ghost.t.reduce((a, b) => a + b, 0) * 100;
                ghostLabel.textContent = done ? '👻 i mål!' : `👻 ${battle.ghost.n}`;
            }
        }
    }
}

function buildHud() {
    document.getElementById('battle-hud')?.remove();
    const hud = document.createElement('div');
    hud.id = 'battle-hud';
    hud.className = 'fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 z-40 bg-rose-100 border-2 border-rose-400 rounded-2xl shadow-lg px-4 py-2.5 w-[min(94vw,26rem)]';
    hud.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <span id="battle-hud-text" class="font-extrabold text-rose-950 text-xs sm:text-sm"></span>
            <button onclick="abortBattle(true)" class="text-xs font-bold text-rose-700 hover:text-rose-900 bg-white/70 rounded-lg px-2 py-0.5">✕</button>
        </div>
        <div class="mt-1.5 space-y-1">
            <div class="h-2.5 bg-white/80 rounded-full overflow-hidden"><div id="battle-bar-me" class="h-full bg-gradient-to-r from-rose-400 to-rose-500 rounded-full transition-all duration-500" style="width:0%"></div></div>
            ${battle.ghost ? `<div class="h-2.5 bg-white/80 rounded-full overflow-hidden"><div id="battle-bar-ghost" class="h-full bg-gradient-to-r from-slate-400 to-slate-500 rounded-full" style="width:0%"></div></div>
            <div id="battle-ghost-status" class="text-[10px] font-bold text-slate-500 text-right"></div>` : ''}
        </div>`;
    document.body.appendChild(hud);
}

function startBattleRun() {
    const orig = Math.random;
    Math.random = mulberry32(battle.seed);
    const pool = (BATTLE_TOPICS[battle.topic] || BATTLE_TOPICS.mix).views;
    // Blanda poolen seedat och upprepa den tills vi har 10 frågor —
    // små områden (t.ex. bara textuppgifter) blir 10 frågor ur samma modul.
    const shuffled = shuffleArray([...pool]);
    battle.order = [];
    for (let i = 0; i < BATTLE_TOTAL; i++) battle.order.push(shuffled[i % shuffled.length]);
    if (pool.length >= BATTLE_TOTAL) battle.order = shuffled.slice(0, BATTLE_TOTAL);
    Math.random = orig;
    battle.index = 0;
    battle.times = [];
    battle.advancing = false;
    battle.startTime = performance.now();
    battle.qStart = null;

    battle.observer = new MutationObserver((mutations) => {
        if (!battle || battle.advancing) return;
        const mod = battle.order[battle.index];
        for (const m of mutations) {
            if (m.type !== 'attributes' || m.attributeName !== 'class') continue;
            const el = m.target;
            if (!(el instanceof HTMLElement)) continue;
            if (el.id === `${mod}-next-wrap` && !el.classList.contains('hidden') && battle.qStart) {
                onBattleSolved();
                return;
            }
        }
    });
    battle.observer.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });

    buildHud();
    battle.hudTimer = setInterval(updateBattleHud, 100);
    gotoBattleQuestion();
}

function onBattleSolved() {
    if (battle.advancing) return;
    battle.advancing = true;
    const dt = Math.round((performance.now() - battle.qStart) / 100); // tiondelar
    battle.times.push(Math.max(1, dt));
    battle.qStart = null;
    updateBattleHud();
    setTimeout(() => {
        if (!battle) return;
        battle.index += 1;
        battle.advancing = false;
        if (battle.index >= battle.order.length) finishBattle();
        else gotoBattleQuestion();
    }, 1400);
}

function finishBattle() {
    clearInterval(battle.hudTimer);
    battle.observer.disconnect();
    const total = battle.times.reduce((a, b) => a + b, 0);
    const meData = { n: battle.name, s: battle.seed, d: battle.difficulty, t: battle.times, v: battle.topic };
    const link = battleLink(meData);
    document.getElementById('battle-hud')?.remove();

    let resultHtml;
    if (battle.ghost) {
        const ghostTotal = battle.ghost.t.reduce((a, b) => a + b, 0);
        const won = total < ghostTotal;
        const tied = total === ghostTotal;
        resultHtml = `
            <div class="text-5xl mb-1">${won ? '🏆' : tied ? '🤝' : '💪'}</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">${won ? 'Du vann!' : tied ? 'Oavgjort!' : battle.ghost.n + ' vann!'}</h2>
            <div class="mt-3 space-y-1.5 text-left">
                <div class="flex justify-between bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 font-bold text-sm"><span>🧑 ${battle.name} (du)</span><span>${fmtTime(total)}</span></div>
                <div class="flex justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-sm"><span>👻 ${battle.ghost.n}</span><span>${fmtTime(ghostTotal)}</span></div>
            </div>
            <p class="text-xs text-slate-500 mt-3">Skicka din egen utmaning tillbaka med länken nedan!</p>`;
    } else {
        resultHtml = `
            <div class="text-5xl mb-1">⚔️</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">Battle klart!</h2>
            <p class="font-bold text-slate-700 mt-2">Din tid: <strong>${fmtTime(total)}</strong> på ${BATTLE_TOTAL} frågor</p>
            <p class="text-sm text-slate-600 mt-1.5">Skicka länken till en kompis — den tävlar mot ditt spöke i realtid!</p>`;
    }

    const ov = document.createElement('div');
    ov.id = 'battle-end-overlay';
    ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 border-rose-400 shadow-2xl p-6 max-w-md w-full text-center max-h-[92vh] overflow-y-auto">
            ${resultHtml}
            <div class="mt-3 flex gap-1.5">
                <input id="battle-link-field" readonly value="${link}" class="flex-1 min-w-0 text-xs bg-slate-100 border border-slate-300 rounded-xl px-2.5 py-2 text-slate-600">
                <button onclick="copyBattleLink()" class="btn-3d bg-sky-500 text-white font-bold px-3 py-2 rounded-xl text-sm whitespace-nowrap">📋 Kopiera</button>
            </div>
            <div class="flex gap-2.5 mt-4">
                <button onclick="restartBattle()" class="btn-3d flex-1 bg-gradient-to-r from-rose-500 to-orange-500 text-white font-display font-bold px-4 py-3 rounded-2xl">⚔️ Nytt battle</button>
                <button onclick="abortBattle(true)" class="btn-3d flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold px-4 py-3 rounded-2xl">Avsluta</button>
            </div>
        </div>`;
    document.body.appendChild(ov);
    playSound('correct');
    battle.finished = true;
}

export function copyBattleLink() {
    const f = document.getElementById('battle-link-field');
    if (!f) return;
    f.select();
    navigator.clipboard?.writeText(f.value).then(() => {
        const btn = f.nextElementSibling;
        if (btn) { btn.textContent = '✓ Kopierad!'; setTimeout(() => btn.textContent = '📋 Kopiera', 1500); }
    }).catch(() => document.execCommand('copy'));
    playSound('click');
}

export function abortBattle(navHome) {
    if (!battle) {
        // Lobbyn kan vara öppen innan något battle-objekt skapats — stäng den ändå.
        document.getElementById('battle-lobby-overlay')?.remove();
        playSound('click');
        return;
    }
    if (battle.observer) battle.observer.disconnect();
    clearInterval(battle.hudTimer);
    const prevDiff = battle.prevDifficulty;
    const sandbox = battle.prevClockSubMode === 'sandbox';
    battle = null;
    document.getElementById('battle-hud')?.remove();
    document.getElementById('battle-end-overlay')?.remove();
    document.getElementById('battle-lobby-overlay')?.remove();
    if (prevDiff && prevDiff !== state.difficulty) window.setDifficulty(prevDiff);
    if (sandbox) setClockSubMode('sandbox');
    playSound('click');
    if (navHome) window.navigateTo('home');
}

export function restartBattle() {
    const ghost = battle?.ghost || null;
    abortBattle(false);
    openBattleLobby(ghost);
}

function countdownThen(fn) {
    const ov = document.createElement('div');
    ov.id = 'battle-countdown';
    ov.className = 'fixed inset-0 z-[96] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm';
    document.body.appendChild(ov);
    let n = 3;
    const tick = () => {
        if (n < 0) { ov.remove(); fn(); return; }
        ov.innerHTML = `<div class="font-display font-extrabold text-8xl text-white drop-shadow-lg animate-pop-in">${n > 0 ? n : '🚀 KÖR!'}</div>`;
        playSound('click');
        n -= 1;
        setTimeout(tick, n < 0 ? 600 : 800);
    };
    tick();
}

function openBattleLobby(ghost) {
    document.getElementById('battle-lobby-overlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'battle-lobby-overlay';
    ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 border-rose-400 shadow-2xl p-6 max-w-sm w-full text-center">
            <div class="text-5xl mb-1">⚔️</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">Mattebattle</h2>
            ${ghost ? `
                <p class="font-bold text-slate-700 mt-2">👻 <strong>${ghost.n}</strong> utmanar dig!</p>
                <p class="text-sm text-slate-600">Tid att slå: <strong>${fmtTime(ghost.t.reduce((a, b) => a + b, 0))}</strong> på ${BATTLE_TOTAL} frågor<br>inom <strong>${(BATTLE_TOPICS[ghost.v] || BATTLE_TOPICS.mix).name}</strong>.<br>Du ser spökets framsteg i realtid medan du räknar.</p>
            ` : `
                <p class="text-sm text-slate-600 mt-2">${BATTLE_TOTAL} frågor på tid! När du är klar får du en länk — skicka den till en kompis som tävlar mot ditt spöke.</p>
                <div class="mt-3 grid grid-cols-2 gap-1.5" id="battle-topic-grid">
                    ${Object.entries(BATTLE_TOPICS).map(([key, t]) => `
                        <button onclick="pickBattleTopic('${key}')" data-topic="${key}" class="battle-topic-btn text-xs font-bold px-2 py-2 rounded-xl border-2 ${key === 'mix' ? 'border-rose-400 bg-rose-50 text-rose-900' : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200'}">${t.name}</button>
                    `).join('')}
                </div>
            `}
            <input id="battle-name-input" maxlength="16" placeholder="Ditt namn..." class="mt-4 w-full text-center font-bold text-lg border-2 border-rose-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-rose-400">
            <button onclick="beginBattle()" class="btn-3d w-full mt-3 bg-gradient-to-r from-rose-500 to-orange-500 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">${ghost ? '⚔️ Anta utmaningen' : '⚔️ Starta battle'}</button>
            <button onclick="abortBattle(false)" class="mt-2 text-sm font-bold text-slate-500 hover:text-slate-700">Avbryt</button>
        </div>`;
    document.body.appendChild(ov);
    if (ghost) battle = { ghost };
    setTimeout(() => document.getElementById('battle-name-input')?.focus(), 100);
}

export function beginBattle() {
    const name = (document.getElementById('battle-name-input')?.value || '').trim() || 'Spelare';
    const ghost = battle?.ghost || null;
    document.getElementById('battle-lobby-overlay')?.remove();
    battle = {
        name,
        ghost,
        seed: ghost ? ghost.s : Math.floor(Math.random() * 1e9),
        topic: ghost ? (ghost.v || 'mix') : (window.__battleTopicChoice || 'mix'),
        difficulty: ghost ? ghost.d : state.difficulty,
        prevDifficulty: state.difficulty,
        prevClockSubMode: state.clockSubMode
    };
    state.levelStepKey = '';
    if (state.difficulty !== battle.difficulty) window.setDifficulty(battle.difficulty);
    if (state.clockSubMode === 'sandbox') setClockSubMode('mix');
    countdownThen(startBattleRun);
}

export function pickBattleTopic(key) {
    window.__battleTopicChoice = key;
    playSound('click');
    document.querySelectorAll('.battle-topic-btn').forEach(btn => {
        const active = btn.dataset.topic === key;
        btn.className = 'battle-topic-btn text-xs font-bold px-2 py-2 rounded-xl border-2 ' + (active
            ? 'border-rose-400 bg-rose-50 text-rose-900'
            : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200');
    });
}

export function startBattle() {
    playSound('click');
    if (battle) return;
    window.__battleTopicChoice = 'mix';
    openBattleLobby(null);
}

// Vid sidladdning: kolla om länken är en utmaning
export function checkBattleHash() {
    const m = location.hash.match(/#b=([A-Za-z0-9\-_]+)/);
    if (!m) return;
    const data = decodeBattle(m[1]);
    if (!data || !Array.isArray(data.t) || !data.n) return;
    openBattleLobby(data);
}

Object.assign(window, { startBattle, beginBattle, abortBattle, restartBattle, copyBattleLink, pickBattleTopic });
