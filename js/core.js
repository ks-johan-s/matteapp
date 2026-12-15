// js/core.js — autogenererad av split.py från original.html

/* =============================================================
   1. GLOBAL STATE & LJUDMOTOR (WEB AUDIO API)
============================================================== */
export const state = {
    currentView: 'home',
    difficulty: 'easy',
    focusMode: false,
    stars: 0,
    streak: 0,
    soundOn: true,
    inputModes: {
        addsub: 'choice',
        mult: 'choice',
        div: 'choice',
        seq: 'choice',
        frac: 'choice',
        combo: 'choice',
        length: 'choice',
        geo: 'choice',
        volweight: 'choice',
        decimal: 'choice',
        chart: 'choice',
        avg: 'choice',
        clock: 'choice',
        coord: 'choice'
    },
    hintSteps: {
        addsub: 1,
        mult: 1,
        div: 1,
        seq: 1,
        frac: 1,
        algo: 1,
        combo: 1,
        clock: 1,
        scale: 1,
        length: 1,
        word: 1,
        geo: 1,
        volweight: 1,
        decimal: 1,
        shop: 1,
        chart: 1,
        avg: 1,
        coord: 1
    },
    addSubMode: 'mix',
    addsubOp: 'add',
    levelModule: null,
    levelStepLabel: '',
    levelStepKey: '',
    resumeStep: null,
    stepProgress: {},
    algoLevel: '',
    currentAddSub: null,
    selectedTable: 'all',
    currentMult: null,
    divSubMode: 'mix',
    multMissing: false,
    comboHands: false,
    scaleHands: false,
    currentDiv: null,
    seqSubMode: 'mix',
    currentSeq: null,
    fracSubMode: 'mix',
    currentFrac: null,
    twinSelected: [],
    algoOp: 'add',
    algoSheetMode: 'guided',
    currentAlgo: null,
    algoLoans: {},
    blankStrikeMode: false,
    lastFocusedCellId: null,
    currentCombo: null,
    clockSubMode: 'mix',
    currentClock: null,
    sandboxHours: 3,
    sandboxMinutes: 0,
    sandboxIsPM: false,
    sandboxTarget: null,
    currentScale: null,
    lengthSubMode: 'mix',
    currentLength: null,
    wordCategory: 'all',
    currentWord: null,
    wordLineRows: {},
    geoSubMode: 'mix',
    currentGeo: null,
    volWeightSubMode: 'mix',
    currentVolWeight: null,
    decimalSubMode: 'mix',
    currentDecimal: null,
    decimalSliderVal: 0,
    shopSubMode: 'mix',
    currentShop: null,
    shopTray: [],
    chartSubMode: 'mix',
    currentChart: null,
    avgSubMode: 'mix',
    currentAvg: null,
    connSubMode: 'mix',
    np6SubMode: 'compare',
    npdSubMode: 'compare',
    probSubMode: 'box',
    clockShowMinutes: false,
    currentConn: null,
    scratchpadOpen: false,
    scratchpadTab: 'grid',
    scratchpadLineRows: {},
    lockedTableCell: null
};

/* =============================================================
   1b. SPARA FRAMSTEG I WEBBLÄSAREN (LOCALSTORAGE, INGET KONTO)
============================================================== */
const SAVE_KEY = 'matteaventyr-save-v1';

// Håller reda på vad vi senast skrev, så att en flik som inte ändrat något
// aldrig skriver alls. Annars kan en suspendad zombie-flik (värst på iPad,
// där Safari håller flikar levande i dagar) skriva tillbaka sin gamla
// in-memory-kopia över nyare framsteg som tjänats in i en annan flik.
let lastSavedJson = null;

export function saveState() {
    try {
        const json = JSON.stringify(state);
        if (json === lastSavedJson) return; // oförändrat — inget att skriva
        localStorage.setItem(SAVE_KEY, json);
        lastSavedJson = json;
    } catch (e) {}
}

// Nycklar som är tillfälliga spel-sessioner snarare än bestående framsteg.
// De får INTE skrivas över vid omläsning — annars kan ett levande frågeobjekt
// (som svaret rättas mot) ersättas med en äldre sparad variant mitt i en övning.
const EPHEMERAL_PREFIX = 'current';
const EPHEMERAL_KEYS = new Set([
    'sandboxHours', 'sandboxMinutes', 'sandboxIsPM', 'sandboxTarget',
    'algoLoans', 'blankStrikeMode', 'lastFocusedCellId', 'scratchpadLineRows',
    'lockedTableCell', 'twinSelected', 'levelModule', 'levelStepLabel',
    'levelStepKey', 'resumeStep', 'scratchpadOpen'
]);

// Läs om state från localStorage när fliken vaknar — då plockar en zombie-flik
// upp framsteg som gjorts i andra flikar istället för att skriva över dem.
export function rebaseStateFromStorage() {
    const saved = loadState();
    if (!saved) return;
    for (const [key, value] of Object.entries(saved)) {
        if (key === 'inputModes' || key === 'hintSteps') continue;
        if (key.startsWith(EPHEMERAL_PREFIX) || EPHEMERAL_KEYS.has(key)) continue;
        state[key] = value;
    }
    if (saved.inputModes) Object.assign(state.inputModes, saved.inputModes);
    if (saved.hintSteps) Object.assign(state.hintSteps, saved.hintSteps);
    const sc = document.getElementById('star-count');
    if (sc) sc.textContent = state.stars;
    const stc = document.getElementById('streak-count');
    if (stc) stc.textContent = state.streak;
    try { window.updateOwl?.(); window.applyTheme?.(); } catch (e) {}
}

export function loadState() {
    try {
        const raw = localStorage.getItem(SAVE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
        return null;
    }
}

// Snabba egenritade verktygstips. Den inbyggda title-tooltipen dröjer ~1,5 s
// och känns trög — vi flyttar title-texten till data-tip vid första mouseover
// (så den inbyggda aldrig hinner visas) och visar vår egen efter 120 ms.
// Delegation gör att det fungerar på alla element, även dynamiskt skapade.
(function initQuickTooltips() {
    const tip = document.createElement('div');
    tip.id = 'app-tooltip';
    document.body.appendChild(tip);
    let tipTimer = null, tipTarget = null;

    function hideTip() {
        clearTimeout(tipTimer);
        tip.classList.remove('show');
        tipTarget = null;
    }

    document.addEventListener('mouseover', (e) => {
        const el = e.target instanceof Element ? e.target.closest('[title],[data-tip]') : null;
        if (!el) return;
        const text = el.getAttribute('title') || el.dataset.tip;
        if (!text) return;
        if (el.hasAttribute('title')) {
            el.dataset.tip = text;
            el.removeAttribute('title');
        }
        if (tipTarget === el) return;
        tipTarget = el;
        clearTimeout(tipTimer);
        tipTimer = setTimeout(() => {
            if (tipTarget !== el) return;
            tip.textContent = text;
            const r = el.getBoundingClientRect();
            const half = tip.offsetWidth / 2;
            const cx = Math.max(half + 8, Math.min(window.innerWidth - half - 8, r.left + r.width / 2));
            tip.style.left = cx + 'px';
            const below = r.bottom + 8 + tip.offsetHeight + 8 < window.innerHeight;
            tip.style.top = below ? (r.bottom + 6) + 'px' : (r.top - 6) + 'px';
            tip.classList.toggle('above', !below);
            tip.classList.add('show');
        }, 120);
    });
    document.addEventListener('mouseout', (e) => {
        if (tipTarget && !tipTarget.contains(e.relatedTarget)) hideTip();
    });
    document.addEventListener('mousedown', hideTip, true);
    window.addEventListener('scroll', hideTip, true);
})();

// Spara automatiskt när sidan lämnas/göms och regelbundet (lägesval, inställningar).
window.addEventListener('pagehide', saveState);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
    else if (document.visibilityState === 'visible') rebaseStateFromStorage();
});
// bfcache-återställning (iOS Safari) — fliken vaknar utan omladdning
window.addEventListener('pageshow', (e) => { if (e.persisted) rebaseStateFromStorage(); });
setInterval(saveState, 4000);

export let audioCtx = null;

export function playSound(type, pitch = 1) {
    if (!state.soundOn) return;
    try {
        if (!audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContext();
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        // en ton = egen oscillator+gain, så ackord/arpeggio kan staplas
        const tone = (freq, t, dur, wave = 'sine', vol = 0.1, slide = 0) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = wave;
            osc.frequency.setValueAtTime(freq * pitch, t);
            if (slide) osc.frequency.linearRampToValueAtTime(slide * pitch, t + dur);
            gain.gain.setValueAtTime(vol, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        };

        if (type === 'click') {
            tone(520, now, 0.06, 'sine', 0.06);
        } else if (type === 'correct') {
            // stigande trestegslinga (C5 E5 G5)
            tone(523.25, now, 0.22, 'triangle', 0.14);
            tone(659.25, now + 0.09, 0.22, 'triangle', 0.13);
            tone(783.99, now + 0.18, 0.22, 'triangle', 0.12);
        } else if (type === 'wrong') {
            tone(220, now, 0.24, 'sawtooth', 0.08, 165);
        } else if (type === 'heart') {
            // glittrande harp-glissando uppåt — magisk fångst-känsla
            const seq = [659.25, 830.61, 987.77, 1318.5, 1568.0];
            seq.forEach((f, i) => tone(f, now + i * 0.055, 0.34, 'sine', 0.13));
            tone(2093, now + 0.28, 0.4, 'sine', 0.05); // skimrande toppnot
        } else if (type === 'pop') {
            // perkussivt knäck när hindret sprängs i hoppet — kort,
            // träigt och torrt, till skillnad från den sjungande
            // rätt-svar-arpeggion som komprecis innan
            tone(520, now, 0.09, 'square', 0.1, 140);
            tone(1180, now + 0.015, 0.06, 'sine', 0.05);
        } else if (type === 'rush') {
            // stigande vinande rusch — som att ta fart på en raketbana
            tone(280, now, 0.55, 'sawtooth', 0.08, 880);
            tone(1046.5, now + 0.3, 0.3, 'sine', 0.09);
        } else if (type === 'fanfare') {
            // liten segermarsch: C E G och ett långt hållet C en oktav upp
            tone(523.25, now, 0.16, 'triangle', 0.15);
            tone(659.25, now + 0.13, 0.16, 'triangle', 0.15);
            tone(783.99, now + 0.26, 0.16, 'triangle', 0.15);
            tone(1046.5, now + 0.39, 0.55, 'triangle', 0.16);
        }
    } catch (e) {}
}

export function refreshSettingsMenu() {
    const rows = [
        ['sound-btn', state.soundOn],
        ['tts-auto-btn', state.ttsAuto],
        ['focus-mode-btn', state.focusMode],
    ];
    for (const [id, on] of rows) {
        const btn = document.getElementById(id);
        if (!btn) continue;
        btn.classList.toggle('on', !!on);
        const st = btn.querySelector('.settings-item-state');
        if (st) st.textContent = on ? 'På' : 'Av';
    }
    const emoji = document.getElementById('sound-emoji');
    if (emoji) emoji.textContent = state.soundOn ? '🔊' : '🔇';
}

export function toggleSettingsMenu() {
    playSound('click');
    document.getElementById('settings-menu')?.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
    const menu = document.getElementById('settings-menu');
    if (!menu || menu.classList.contains('hidden')) return;
    if (menu.contains(e.target) || e.target.closest?.('#settings-btn')) return;
    menu.classList.add('hidden');
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('settings-menu')?.classList.add('hidden');
});

export function toggleSound() {
    state.soundOn = !state.soundOn;
    refreshSettingsMenu();
}

export function toggleFocusMode() {
    playSound('click');
    state.focusMode = !state.focusMode;
    document.body.classList.toggle('focus-mode-active', state.focusMode);
    refreshSettingsMenu();
}

export function addReward(points = 1) {
    playSound('correct');
    state.stars += points;
    state.streak += 1;
    if (state.levelStepKey) {
        if (!state.stepProgress) state.stepProgress = {};
        state.stepProgress[state.levelStepKey] = Math.min((state.stepProgress[state.levelStepKey] || 0) + 1, 9);
        if (window.updateLevelBreadcrumb) window.updateLevelBreadcrumb();
        if (window.renderResumeCard) window.renderResumeCard();
    }
    flyStarsToCounter(Math.min(points, 3));
    if (typeof window.matteCelebrate === 'function') window.matteCelebrate(points);
    document.getElementById('star-count').textContent = state.stars;
    document.getElementById('streak-count').textContent = state.streak;
    saveState();
}

// ⭐ Stjärnor flyger från det rätta svaret upp till räknaren i headern.
function flyStarsToCounter(count) {
    const badge = document.getElementById('star-count')?.parentElement;
    if (!badge) return;
    const t = badge.getBoundingClientRect();
    const view = document.getElementById(`view-${state.currentView}`);
    const origin = view?.querySelector('.opt-correct')
        || view?.querySelector('[id$="-feedback"]:not(.hidden)')
        || view?.querySelector('.rounded-3xl');
    const o = origin ? origin.getBoundingClientRect()
        : { left: innerWidth / 2 - 16, top: innerHeight / 2, width: 32, height: 32 };
    for (let i = 0; i < count; i++) {
        setTimeout(() => {
            const star = document.createElement('span');
            star.className = 'flying-star';
            star.textContent = '⭐';
            star.style.left = `${o.left + o.width / 2 - 16}px`;
            star.style.top = `${o.top - 6}px`;
            document.body.appendChild(star);
            requestAnimationFrame(() => {
                const dx = t.left + t.width / 2 - (o.left + o.width / 2);
                const dy = t.top + t.height / 2 - (o.top + 8);
                star.style.transform = `translate(${dx}px, ${dy}px) scale(0.4) rotate(${Math.round(Math.random() * 30 - 15)}deg)`;
            });
            star.addEventListener('transitionend', () => {
                star.remove();
                badge.classList.remove('star-pop');
                void badge.offsetWidth;
                badge.classList.add('star-pop');
            }, { once: true });
        }, i * 150);
    }
}

// Flyttar fokus till den första synliga svarsrutan i den aktiva vyn
// (skriv-läget). Körs efter varje genererad fråga – se main.js.
export function focusAnswerInput() {
    setTimeout(() => {
        if (!document.getElementById('demo-overlay')?.classList.contains('hidden')) return;
        const view = document.getElementById(`view-${state.currentView}`);
        if (!view) return;
        const inp = view.querySelector('input[id$="-type-input"], input#word-final-input, input[id^="frac-input-"], input[id^="algo-ans-"]');
        if (inp && inp.offsetParent !== null) inp.focus({ preventScroll: true });
    }, 90);
}

export function resetStreak() {
    playSound('wrong');
    state.streak = 0;
    document.getElementById('streak-count').textContent = '0';
    saveState();
}
