/* =============================================================
   MATTEBATTLE — spöklopp via delbar länk (serverlöst)
   Samma seed → samma 10 frågor för båda spelarna. Utmanarens
   svarstider kodas in i länken; motspelaren ser spöket avancera
   i realtid. Lägst total tid över 10 frågor vinner.
============================================================== */
import { state, playSound } from './core.js';
import { shuffleArray } from './utils.js';
import { setClockSubMode } from './modules/clock.js';
import { setFracSubMode } from './modules/frac.js';
import { setChartSubMode } from './modules/chart.js';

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
    const myPct = (battle.times.length / BATTLE_TOTAL) * 100;
    if (myBar) myBar.style.width = `${myPct}%`;
    const myRacer = document.getElementById('battle-racer-me');
    if (myRacer) myRacer.style.left = `${4 + myPct * 0.9}%`;
    // Live-motståndare: stapeln drivs av riktiga framstegsmeddelanden
    if (battle.liveOpponent && typeof live !== 'undefined' && live) {
        const ob = document.getElementById('battle-bar-ghost');
        const oppPct = Math.min(1, (live.oppProgress || 0) / BATTLE_TOTAL) * 100;
        if (ob) ob.style.width = `${oppPct}%`;
        const oppRacer = document.getElementById('battle-racer-opp');
        if (oppRacer) {
            oppRacer.style.left = `${4 + oppPct * 0.9}%`;
            // motståndaren löste precis en fråga — hoppa till!
            if ((live.oppProgress || 0) > (battle._lastOppProgress || 0)) {
                oppRacer.classList.remove('opp-advance');
                void oppRacer.offsetWidth;
                oppRacer.classList.add('opp-advance');
            }
            battle._lastOppProgress = live.oppProgress || 0;
        }
        const lbl = document.getElementById('battle-ghost-status');
        if (lbl) lbl.textContent = live.dropped ? '👻 lämnade' : `⚡ ${live.oppName || 'motståndare'} • ${live.oppProgress || 0}/${BATTLE_TOTAL}`;
    }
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
            const ghostRacer = document.getElementById('battle-racer-opp');
            if (ghostRacer) ghostRacer.style.left = `${4 + prog * 100 * 0.9}%`;
            if (ghostLabel) {
                const done = elapsed >= battle.ghost.t.reduce((a, b) => a + b, 0) * 100;
                ghostLabel.textContent = done ? '👻 i mål!' : `👻 ${battle.ghost.n}`;
            }
        }
    }
}

function buildHud() {
    document.getElementById('battle-hud')?.remove();
    document.body.classList.remove('battle-active');
    const isLive = !!battle.liveOpponent;
    const oppName = isLive ? (live?.oppName || 'Motståndare') : (battle.ghost?.n || '');
    const hud = document.createElement('div');
    hud.id = 'battle-hud';
    hud.className = 'fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 z-40 bg-rose-100 border-3 border-rose-500 rounded-2xl shadow-xl px-4 py-2.5 w-[min(94vw,26rem)]';
    hud.innerHTML = `
        <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-extrabold uppercase tracking-wider ${isLive ? 'text-white bg-rose-500' : 'text-rose-700 bg-white/70'} rounded-md px-1.5 py-0.5">${isLive ? '⚡ Live-race' : '👻 Spöklopp'}</span>
            <span id="battle-hud-text" class="font-extrabold text-rose-950 text-xs sm:text-sm flex-1 text-center"></span>
            <button onclick="abortBattle(true)" class="text-xs font-bold text-rose-700 hover:text-rose-900 bg-white/70 rounded-lg px-2 py-0.5" title="Avsluta racet">✕</button>
        </div>
        <div class="mt-2 space-y-1.5">
            <div>
                <div class="race-lane-name text-rose-800">🧑 ${battle.name} (du)</div>
                <div class="race-lane race-lane-mine">
                    <div class="race-lane-fill" id="battle-bar-me" style="width:0%"></div>
                    <div class="race-lane-racer" id="battle-racer-me" style="left:4%">🐰</div>
                    <div class="race-lane-flag">🏁</div>
                </div>
            </div>
            ${(battle.ghost || battle.liveOpponent) ? `<div>
                <div class="race-lane-name text-slate-600" id="battle-ghost-status">${isLive ? '⚡' : '👻'} ${oppName}</div>
                <div class="race-lane race-lane-opp">
                    <div class="race-lane-fill" id="battle-bar-ghost" style="width:0%"></div>
                    <div class="race-lane-racer" id="battle-racer-opp" style="left:4%">${isLive ? '🦊' : '👻'}</div>
                    <div class="race-lane-flag">🏁</div>
                </div>
            </div>` : ''}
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
    document.body.classList.add('battle-active');
    battle.hudTimer = setInterval(updateBattleHud, 100);
    gotoBattleQuestion();
}

function onBattleSolved() {
    if (battle.advancing) return;
    battle.advancing = true;
    const dt = Math.round((performance.now() - battle.qStart) / 100); // tiondelar
    battle.times.push(Math.max(1, dt));
    battle.qStart = null;
    if (battle.liveOpponent && typeof live !== 'undefined' && live?.conn?.open) {
        liveSend({ type: 'progress', n: battle.times.length, t: battle.times.reduce((a, b) => a + b, 0) });
    }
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

    // Live-läge: egen resultatskärm när motståndarens sluttid anlänt
    if (battle.liveOpponent && typeof live !== 'undefined' && live) {
        liveSend({ type: 'done', times: battle.times });
        // skicka om tills motståndaren kvitterar — sluttiden får inte gå förlorad
        let doneTries = 0;
        live.doneRetryTimer = setInterval(() => {
            if (!live || live.doneRetryTimer === null) return;
            if (++doneTries > 15 || !liveSend({ type: 'done', times: battle.times })) {
                clearInterval(live.doneRetryTimer);
                live.doneRetryTimer = null;
            }
        }, 1000);
        document.getElementById('battle-hud')?.remove();
    document.body.classList.remove('battle-active');
        const waitOverlay = () => {
            const ov = document.createElement('div');
            ov.id = 'battle-end-overlay';
            ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
            ov.innerHTML = `<div class="bg-white rounded-3xl border-4 border-sky-400 shadow-2xl p-6 max-w-sm w-full text-center">
                <div class="text-5xl mb-1 animate-bounce-slow inline-block">⏳</div>
                <h2 class="font-display font-bold text-xl text-slate-900">Du är i mål på ${fmtTime(total)}!</h2>
                <p class="text-sm text-slate-600 mt-2">Väntar på att ${live.oppName || 'motståndaren'} kör klart...</p>
            </div>`;
            document.body.appendChild(ov);
        };
        if (!live.oppDone && !live.dropped) {
            waitOverlay();
            const poll = setInterval(() => {
                if (!live) { clearInterval(poll); return; }
                if (live.oppDone || live.dropped) {
                    clearInterval(poll);
                    document.getElementById('battle-end-overlay')?.remove();
                    showLiveResult(total);
                }
            }, 400);
        } else {
            showLiveResult(total);
        }
        battle.finished = true;
        return;
    }
    const meData = { n: battle.name, s: battle.seed, d: battle.difficulty, t: battle.times, v: battle.topic };
    const link = battleLink(meData);
    document.getElementById('battle-hud')?.remove();
    document.body.classList.remove('battle-active');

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
    if (typeof live !== 'undefined' && live && !document.getElementById('battle-end-overlay')) {
        try { live.conn?.send({ type: 'bye' }); } catch (e) {}
        liveCleanup();
    }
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
    const prevs = {
        clock: battle.prevClockSubMode,
        frac: battle.prevFracSubMode,
        chart: battle.prevChartSubMode
    };
    battle = null;
    document.getElementById('battle-hud')?.remove();
    document.getElementById('battle-end-overlay')?.remove();
    document.getElementById('battle-lobby-overlay')?.remove();
    document.body.classList.remove('battle-active');
    if (prevDiff && prevDiff !== state.difficulty) window.setDifficulty(prevDiff);
    if (sandbox) setClockSubMode('sandbox');
    if (!sandbox && prevs.clock && prevs.clock !== state.clockSubMode) setClockSubMode(prevs.clock);
    if (prevs.frac && prevs.frac !== state.fracSubMode) setFracSubMode(prevs.frac);
    if (prevs.chart && prevs.chart !== state.chartSubMode) setChartSubMode(prevs.chart);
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
            ${!ghost ? `
            <div class="mt-3 pt-3 border-t border-slate-200">
                <div class="text-[11px] font-bold text-slate-500 mb-2">eller spela samtidigt mot någon i rummet:</div>
                <div class="flex gap-2">
                    <button onclick="hostLiveBattle()" class="flex-1 text-sm font-bold px-3 py-2.5 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900">📡 Skapa live-rum <span class="text-[9px] bg-amber-200 text-amber-800 px-1 rounded">exp</span></button>
                    <button onclick="joinLiveBattle()" class="flex-1 text-sm font-bold px-3 py-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900">🔗 Gå med med kod</button>
                </div>
            </div>` : ''}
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
        prevClockSubMode: state.clockSubMode,
        prevFracSubMode: state.fracSubMode,
        prevChartSubMode: state.chartSubMode
    };
    state.levelStepKey = '';
    if (state.difficulty !== battle.difficulty) window.setDifficulty(battle.difficulty);
    // Samma seed ska ge samma frågor hos båda spelarna — därför måste
    // del-lägena vara identiska. Tvinga mix (roterar alla varianter)
    // och återställ spelarens eget läge när loppet är över.
    if (state.clockSubMode !== 'mix') setClockSubMode('mix');
    if (state.fracSubMode !== 'mix') setFracSubMode('mix');
    if (state.chartSubMode !== 'mix') setChartSubMode('mix');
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



function showLiveResult(myTotal) {
    if (!live) return;
    const oppTotal = live.oppDone ? live.oppDone.total : null;
    const dropped = live.dropped && !oppTotal;
    const won = oppTotal !== null && myTotal < oppTotal;
    const tied = oppTotal !== null && myTotal === oppTotal;
    const ov = document.createElement('div');
    ov.id = 'battle-end-overlay';
    ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 border-sky-400 shadow-2xl p-6 max-w-md w-full text-center">
            <div class="text-5xl mb-1">${dropped ? '😢' : won ? '🏆' : tied ? '🤝' : '💪'}</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">${dropped ? 'Motståndaren lämnade' : won ? 'Du vann!' : tied ? 'Oavgjort!' : live.oppName + ' vann!'}</h2>
            <div class="mt-3 space-y-1.5 text-left">
                <div class="flex justify-between bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 font-bold text-sm"><span>🧑 ${live.myName} (du)</span><span>${fmtTime(myTotal)}</span></div>
                <div class="flex justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-sm"><span>⚡ ${live.oppName || 'Motståndare'}</span><span>${oppTotal !== null ? fmtTime(oppTotal) : 'avbröt'}</span></div>
            </div>
            <div class="flex gap-2.5 mt-4">
                <button onclick="endLiveAndHome()" class="btn-3d flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold px-4 py-3 rounded-2xl">Tillbaka</button>
            </div>
        </div>`;
    document.body.appendChild(ov);
    playSound(won ? 'correct' : 'click');
}

export function endLiveAndHome() {
    try { live?.conn?.send({ type: 'bye' }); } catch (e) {}
    liveCleanup();
    abortBattle(true);
}

/* =============================================================
   LIVE-BATTLE (EXPERIMENTELLT) — äkta samtidigt spel via WebRTC
   PeerJS molnsignaling, ingen egen server. Värd skapar rumskod,
   gäst ansluter, båda ser varandras framsteg i realtid.
============================================================== */
let peerJsReady = null;
function loadPeerJs() {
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

let live = null; // { peer, conn, isHost, code, myName, oppName, oppProgress, race }

function liveCleanup() {
    stopHeartbeat();
    try { live?.conn?.close(); } catch (e) {}
    try { live?.peer?.destroy(); } catch (e) {}
    live = null;
}

function makeRoomCode() {
    const alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 4; i++) c += alpha[Math.floor(Math.random() * alpha.length)];
    return c;
}

function showLiveError(msg) {
    const el = document.getElementById('live-status');
    if (el) {
        el.innerHTML = `<span class="text-rose-600">⚠️ ${msg}</span><br><span class="text-slate-500 text-xs">Live-läget kräver att WebRTC inte blockeras — prova spökläget istället, det funkar alltid!</span>`;
    }
}

// ---- VÄRD ----
export function hostLiveBattle() {
    playSound('click');
    document.getElementById('battle-lobby-overlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'battle-lobby-overlay';
    ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 border-sky-400 shadow-2xl p-6 max-w-sm w-full text-center">
            <div class="text-5xl mb-1">📡</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">Live-battle <span class="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full align-middle">experimentellt</span></h2>
            <input id="live-name-input" maxlength="16" placeholder="Ditt namn..." class="mt-3 w-full text-center font-bold text-lg border-2 border-sky-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-sky-400">
            <div class="mt-3 grid grid-cols-2 gap-1.5" id="battle-topic-grid">
                ${Object.entries(BATTLE_TOPICS).map(([key, t]) => `
                    <button onclick="pickBattleTopic('${key}')" data-topic="${key}" class="battle-topic-btn text-xs font-bold px-2 py-2 rounded-xl border-2 ${key === 'mix' ? 'border-sky-400 bg-sky-50 text-sky-900' : 'border-slate-200 bg-white text-slate-600 hover:border-sky-200'}">${t.name}</button>
                `).join('')}
            </div>
            <button onclick="createLiveRoom()" class="btn-3d w-full mt-3 bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">Skapa rum</button>
            <div id="live-status" class="mt-3 text-sm font-bold text-slate-600"></div>
            <button onclick="closeLiveLobby()" class="mt-2 text-sm font-bold text-slate-500 hover:text-slate-700">Avbryt</button>
        </div>`;
    document.body.appendChild(ov);
    window.__battleTopicChoice = 'mix';
    setTimeout(() => document.getElementById('live-name-input')?.focus(), 100);
}

export async function createLiveRoom() {
    const name = (document.getElementById('live-name-input')?.value || '').trim() || 'Värden';
    const status = document.getElementById('live-status');
    if (status) status.textContent = 'Kopplar upp...';
    try {
        await loadPeerJs();
    } catch (e) {
        showLiveError('Kunde inte ladda spelbiblioteket (nätvärsblockering?)');
        return;
    }
    const code = makeRoomCode();
    liveCleanup();
    live = { isHost: true, code, myName: name, oppProgress: 0, oppDone: null, myProgress: 0 };
    try {
        live.peer = new Peer('matteaventyr-live-' + code, { debug: 0 });
    } catch (e) {
        showLiveError('WebRTC stöds inte i den här webbläsaren');
        return;
    }
    const createBtn = document.querySelector('#battle-lobby-overlay button[onclick="createLiveRoom()"]');
    if (createBtn) { createBtn.disabled = true; createBtn.classList.add('opacity-40'); }
    live.peer.on('open', () => {
        if (status) status.innerHTML = `
            <div class="bg-sky-50 border-2 border-sky-300 rounded-2xl p-3">
                <div class="text-xs text-slate-500 font-bold">Rumskod — ropa ut eller skriv på tavlan:</div>
                <div class="font-display font-extrabold text-4xl tracking-[0.3em] text-sky-700 my-1">${code}</div>
                <div class="text-xs text-slate-500">Väntar på motspelare...</div>
            </div>`;
    });
    live.peer.on('connection', (conn) => {
        live.conn = conn;
        conn.on('data', (msg) => handleLiveMessage(msg));
        conn.on('close', () => handleLiveDrop());
        conn.on('open', () => {
            // värd väntar på join-meddelandet innan start-knappen visas
        });
    });
    live.peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
            // koden upptagen — försök med ny
            live.peer.destroy();
            createLiveRoomRetry(name);
        } else {
            showLiveError('Anslutningsfel: ' + err.type);
        }
    });
}

function createLiveRoomRetry(name) {
    const input = document.getElementById('live-name-input');
    if (input) input.value = name;
    createLiveRoom();
}

// ---- GÄST ----
export function joinLiveBattle() {
    playSound('click');
    document.getElementById('battle-lobby-overlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'battle-lobby-overlay';
    ov.className = 'fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs';
    ov.innerHTML = `
        <div class="bg-white rounded-3xl border-4 border-emerald-400 shadow-2xl p-6 max-w-sm w-full text-center">
            <div class="text-5xl mb-1">🔗</div>
            <h2 class="font-display font-bold text-2xl text-slate-900">Gå med i live-battle</h2>
            <input id="live-name-input" maxlength="16" placeholder="Ditt namn..." class="mt-3 w-full text-center font-bold text-lg border-2 border-emerald-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-emerald-400">
            <input id="live-code-input" maxlength="4" placeholder="KOD" class="mt-2 w-full text-center font-display font-extrabold text-2xl tracking-[0.3em] uppercase border-2 border-emerald-200 rounded-2xl px-3 py-2.5 focus:outline-none focus:border-emerald-400">
            <button onclick="connectLiveRoom()" class="btn-3d w-full mt-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">Anslut</button>
            <div id="live-status" class="mt-3 text-sm font-bold text-slate-600"></div>
            <button onclick="closeLiveLobby()" class="mt-2 text-sm font-bold text-slate-500 hover:text-slate-700">Avbryt</button>
        </div>`;
    document.body.appendChild(ov);
    setTimeout(() => document.getElementById('live-name-input')?.focus(), 100);
}

export async function connectLiveRoom() {
    const name = (document.getElementById('live-name-input')?.value || '').trim() || 'Gästen';
    const code = (document.getElementById('live-code-input')?.value || '').trim().toUpperCase();
    if (code.length !== 4) { showLiveError('Skriv in den 4-siffriga koden'); return; }
    const status = document.getElementById('live-status');
    if (status) status.textContent = 'Kopplar upp...';
    try { await loadPeerJs(); } catch (e) { showLiveError('Kunde inte ladda spelbiblioteket'); return; }
    liveCleanup();
    live = { isHost: false, code, myName: name, oppProgress: 0, oppDone: null, myProgress: 0 };
    try {
        live.peer = new Peer({ debug: 0 });
    } catch (e) { showLiveError('WebRTC stöds inte'); return; }
    live.peer.on('open', () => {
        const conn = live.peer.connect('matteaventyr-live-' + code, { reliable: true });
        live.conn = conn;
        conn.on('open', () => {
            conn.send({ type: 'join', name });
            // ansluten — lås formuläret så man inte trycker igen eller tappar bort sig
            document.querySelectorAll('#battle-lobby-overlay input, #battle-lobby-overlay button').forEach(el => {
                if (el.closest('button')?.textContent === 'Avbryt' || el.textContent === 'Avbryt') return;
                if (el.tagName === 'INPUT') el.disabled = true;
                else if (!el.closest('#live-status')) el.classList.add('hidden');
            });
            if (status) status.innerHTML = '<span class="text-emerald-700">✅ Ansluten!</span> Väntar på att värden startar...<br><span class="text-xs font-semibold text-slate-400">Håll appen öppen och skärmen tänd! 📱</span>';
        });
        conn.on('data', (msg) => handleLiveMessage(msg));
        conn.on('close', () => handleLiveDrop());
        setTimeout(() => {
            if (live && !live.oppName && status) showLiveError('Inget svar — stämmer koden?');
        }, 6000);
    });
    live.peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') showLiveError('Hittar inget rum med den koden — stämmer den?');
        else showLiveError('Anslutningsfel: ' + err.type);
    });
}

// ---- PROTOKOLL ----
function liveSend(msg) {
    try {
        if (live?.conn?.open) { live.conn.send(msg); return true; }
    } catch (e) {}
    return false;
}

function startHeartbeat() {
    stopHeartbeat();
    live.lastPong = performance.now();
    live.hbTimer = setInterval(() => {
        if (!live) return stopHeartbeat();
        liveSend({ type: 'ping' });
        // ingen pong på 12 sekunder — anslutningen är troligen död även
        // om inget close-event kommit (iOS pausar radio/JS utan att säga det)
        if (performance.now() - live.lastPong > 12000 && !live.announcedDrop) {
            live.announcedDrop = true;
            if (battle && !battle.finished) {
                const hud = document.getElementById('battle-hud-text');
                if (hud) hud.innerHTML += ' <span class="text-slate-500">(motspelaren nås inte 😢)</span>';
                live.dropped = true;
            } else {
                showLiveError('Tappar kontakten med motspelaren — håll appen i förgrunden!');
            }
        }
    }, 3000);
}

function stopHeartbeat() {
    if (live?.hbTimer) clearInterval(live.hbTimer);
    if (live?.startRetryTimer) clearInterval(live.startRetryTimer);
    if (live?.doneRetryTimer) clearInterval(live.doneRetryTimer);
    if (live) { live.hbTimer = null; live.startRetryTimer = null; live.doneRetryTimer = null; }
}

function handleLiveMessage(msg) {
    if (!live || !msg) return;
    if (msg.type === 'ping') { liveSend({ type: 'pong' }); return; }
    if (msg.type === 'pong') { live.lastPong = performance.now(); return; }
    if (msg.type === 'ready') {
        // gästen kvitterade start — sluta skicka om och dra igång synkat
        if (live.startRetryTimer) { clearInterval(live.startRetryTimer); live.startRetryTimer = null; }
        if (live.waitingReadyRace) {
            const race = live.waitingReadyRace;
            live.waitingReadyRace = null;
            live.race = race;
            document.getElementById('battle-lobby-overlay')?.remove();
            beginLiveRace();
        }
        return;
    }
    if (msg.type === 'doneack') {
        if (live.doneRetryTimer) { clearInterval(live.doneRetryTimer); live.doneRetryTimer = null; }
        return;
    }
    const status = document.getElementById('live-status');
    if (msg.type === 'join' && live.isHost) {
        live.oppName = String(msg.name || 'Gästen').slice(0, 16);
        liveSend({ type: 'welcome', name: live.myName });
        startHeartbeat();
        if (status) status.innerHTML = `
            <div class="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-3">
                <strong>${live.oppName}</strong> har anslutit! 🎉
            </div>
            <button onclick="launchLiveRace()" class="btn-3d w-full mt-3 bg-gradient-to-r from-rose-500 to-orange-500 text-white font-display font-bold px-4 py-3 rounded-2xl text-lg">⚔️ Starta racet!</button>`;
        playSound('correct');
    }
    if (msg.type === 'welcome' && !live.isHost) {
        live.oppName = String(msg.name || 'Värden').slice(0, 16);
        startHeartbeat();
        if (status) status.innerHTML = `Spelar mot <strong>${live.oppName}</strong> — väntar på start...<br><span class="text-xs font-semibold text-slate-400">Håll appen öppen och skärmen tänd! 📱</span>`;
    }
    if (msg.type === 'start') {
        liveSend({ type: 'ready' });
        setTimeout(() => liveSend({ type: 'ready' }), 300);
        setTimeout(() => liveSend({ type: 'ready' }), 700);
        if (live.race) return; // dubblett av start (värden skickar om tills kvitto)
        live.race = { seed: msg.seed, topic: msg.topic, difficulty: msg.difficulty };
        document.getElementById('battle-lobby-overlay')?.remove();
        beginLiveRace();
    }
    if (msg.type === 'progress') {
        live.oppProgress = msg.n;
        live.oppTime = msg.t;
    }
    if (msg.type === 'done') {
        liveSend({ type: 'doneack' });
        live.oppDone = { times: msg.times, total: msg.times.reduce((a, b) => a + b, 0) };
    }
    if (msg.type === 'bye') handleLiveDrop();
}

function handleLiveDrop() {
    if (!live) return;
    if (battle && !battle.finished) {
        // motspelaren försvann mitt i racet — informera men låt spelaren köra klart
        const hud = document.getElementById('battle-hud-text');
        if (hud) hud.innerHTML += ' <span class="text-slate-500">(motspelaren lämnade 😢)</span>';
        if (live) live.dropped = true;
    } else {
        showLiveError('Motspelaren kopplade ner');
    }
}

export function closeLiveLobby() {
    liveCleanup();
    document.getElementById('battle-lobby-overlay')?.remove();
    playSound('click');
}

// ---- RACET ----
export function launchLiveRace() {
    if (!live?.conn) return;
    const race = {
        seed: Math.floor(Math.random() * 1e9),
        topic: window.__battleTopicChoice || 'mix',
        difficulty: state.difficulty
    };
    // Skicka start om och om igen tills gästen kvitterar med 'ready' —
    // meddelanden kan svart-hålas av NAT-timeouts eller en pausad iPad
    // utan att något fel syns. Gästen ignorerar dubbletter.
    const startMsg = { type: 'start', ...race };
    liveSend(startMsg);
    let tries = 0;
    live.startRetryTimer = setInterval(() => {
        if (!live || live.startRetryTimer === null) return;
        if (++tries > 20 || !liveSend(startMsg)) {
            clearInterval(live.startRetryTimer);
            live.startRetryTimer = null;
        }
    }, 800);
    // Värden startar inte förrän gästen kvitterat — annars får värden
    // nätverksfördröjningen som orättvist försprång. Vänteskärm medan
    // kvittot anländer; fallback om gästen är helt oåtkomlig.
    live.waitingReadyRace = race;
    const status = document.getElementById('live-status');
    if (status) status.innerHTML = '<span class="text-sky-700">⏳ Startar — väntar på att gästen svarar...</span>';
    setTimeout(() => {
        if (live?.waitingReadyRace) {
            // inget kvitto — starta ändå hellre än att fastna, men varna
            console.warn('livebattle: inget ready-kvitto, startar ändå');
            const r = live.waitingReadyRace;
            live.waitingReadyRace = null;
            live.race = r;
            document.getElementById('battle-lobby-overlay')?.remove();
            beginLiveRace();
        }
    }, 5000);
}

function beginLiveRace() {
    const race = live.race;
    battle = {
        name: live.myName,
        ghost: null,
        liveOpponent: { name: live.oppName },
        seed: race.seed,
        topic: race.topic,
        difficulty: race.difficulty,
        prevDifficulty: state.difficulty,
        prevClockSubMode: state.clockSubMode,
        prevFracSubMode: state.fracSubMode,
        prevChartSubMode: state.chartSubMode
    };
    state.levelStepKey = '';
    if (state.difficulty !== race.difficulty) window.setDifficulty(race.difficulty);
    // Samma seed ska ge samma frågor hos båda spelarna — därför måste
    // del-lägena vara identiska. Tvinga mix (roterar alla varianter)
    // och återställ spelarens eget läge när loppet är över.
    if (state.clockSubMode !== 'mix') setClockSubMode('mix');
    if (state.fracSubMode !== 'mix') setFracSubMode('mix');
    if (state.chartSubMode !== 'mix') setChartSubMode('mix');
    countdownThen(startBattleRun);
}

Object.assign(window, { startBattle, beginBattle, abortBattle, restartBattle, copyBattleLink, pickBattleTopic, hostLiveBattle, joinLiveBattle, createLiveRoom, connectLiveRoom, launchLiveRace, closeLiveLobby, endLiveAndHome });
