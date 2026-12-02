// js/olle.js — Olle som handledare: en liten levande följeslagare i övningsvyerna.
// Återhållsam som princip: reagerar på rätt/fel, pulserar när en ledtråd är
// lämplig, och läser upp på begäran. Försvinner i fokusläge och under battle.
import { state, playSound } from './core.js';
import { owlSVG } from './owl.js';
import { getEquipped } from './starshop.js';

const CORRECT_LINES = [
    'Snyggt! 🎉', 'Bra jobbat!', 'Det satt!', 'Starkt tänkt!',
    'Du är på gång! 💪', 'Javisst — så ska det se ut!', 'Rätt igen — du har flytet!'
];
const WRONG_LINES = [
    'Bra försök — testa igen!', 'Misstag är så hjärnan växer 💪',
    'Nära! Kolla vad fällan var 👀', 'Du är nära — ett steg till!',
    'Inget fel i att felas — kör igen!'
];
const HINT_LINE = 'Vill du ha en ledtråd? Tryck på mig så visar jag! 💡';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const EXERCISE_VIEWS = ['addsub', 'mult', 'div', 'conn', 'np6', 'npd', 'prob', 'seq', 'frac', 'algo', 'combo', 'clock', 'scale', 'length', 'word', 'geo', 'volweight', 'decimal', 'shop', 'chart', 'avg'];

let wrongStreak = 0;
let bubbleTimer = null;
let ttsVoice = null;

function getTtsVoice() {
    if (ttsVoice) return ttsVoice;
    const voices = speechSynthesis?.getVoices() || [];
    ttsVoice = voices.find(v => v.lang === 'sv-SE') || voices.find(v => v.lang?.startsWith('sv')) || null;
    return ttsVoice;
}
// röstlistan laddas asynkront i många webbläsare
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { ttsVoice = null; getTtsVoice(); };

export function olleSpeak(text) {
    if (!('speechSynthesis' in window) || !state.soundOn) return;
    speechSynthesis.cancel();
    const clean = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'sv-SE';
    const v = getTtsVoice();
    if (v) u.voice = v;
    u.rate = state.olleTtsSlow ? 0.8 : 1;
    speechSynthesis.speak(u);
}

function visibleExerciseView() {
    if (!state.currentView || !EXERCISE_VIEWS.includes(state.currentView)) return null;
    const sec = document.getElementById(`view-${state.currentView}`);
    return sec && !sec.classList.contains('hidden') ? sec : null;
}

function questionText() {
    const sec = visibleExerciseView();
    if (!sec) return '';
    const el = sec.querySelector('[id$="-question-text"], [id$="-problem-text"]');
    return el ? el.textContent.trim() : '';
}

function showBubble(html, { tts = false } = {}) {
    const b = document.getElementById('olle-bubble');
    if (!b) return;
    const text = html.replace(/<[^>]*>/g, '');
    b.innerHTML = `${html}<button onclick="olleSpeakCurrentBubble()" class="olle-bubble-speaker" title="Läs upp">🔊</button>`;
    b.dataset.text = text;
    b.classList.remove('olle-bubble-hide');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.add('olle-bubble-hide'), 4200);
    if (tts) olleSpeak(text);
}

export function olleSpeakCurrentBubble() {
    const b = document.getElementById('olle-bubble');
    if (b?.dataset.text) olleSpeak(b.dataset.text);
    playSound('click');
}

function setMood(mood) {
    const w = document.getElementById('olle-guide');
    if (!w) return;
    w.classList.remove('olle-celebrate', 'olle-encourage');
    void w.offsetWidth;
    if (mood) w.classList.add(`olle-${mood}`);
}

// Reaktion på feedback — anropas från showFeedback via window.__olleReact
function onFeedback(isSuccess) {
    if (!visibleExerciseView()) return;
    if (isSuccess) {
        wrongStreak = 0;
        clearHintPulse();
        setMood('celebrate');
        showBubble(pick(CORRECT_LINES));
    } else {
        wrongStreak += 1;
        setMood('encourage');
        if (wrongStreak >= 2) {
            setHintPulse();
            showBubble(HINT_LINE);
        } else {
            showBubble(pick(WRONG_LINES));
        }
    }
}

function setHintPulse() { document.getElementById('olle-guide')?.classList.add('olle-hint-pulse'); }
function clearHintPulse() { document.getElementById('olle-guide')?.classList.remove('olle-hint-pulse'); }

// Tryck på Olle: ledtråd om pulserad, annars läs frågan högt
export function olleTap() {
    const guide = document.getElementById('olle-guide');
    if (guide?.classList.contains('olle-hint-pulse')) {
        clearHintPulse();
        wrongStreak = 0;
        const sec = visibleExerciseView();
        const hintBtn = sec?.querySelector('button[onclick*="howTo"], button[onclick*="showHint"], button[onclick*="Hint"]');
        if (hintBtn) { hintBtn.click(); return; }
    }
    const q = questionText();
    if (q) olleSpeak(q);
    playSound('click');
}

export function toggleTtsAuto() {
    state.ttsAuto = !state.ttsAuto;
    playSound('click');
    const btn = document.getElementById('tts-auto-btn');
    if (btn) {
        btn.className = 'w-9 h-9 rounded-2xl border flex items-center justify-center text-base ' +
            (state.ttsAuto ? 'bg-violet-500 border-violet-600 text-white' : 'bg-slate-100 hover:bg-slate-200 border-slate-300');
    }
    if (state.ttsAuto) { const q = questionText(); if (q) olleSpeak(q); }
    else speechSynthesis?.cancel();
}

// Autouppläsning: nya frågor läses när ttsAuto är på. MutationObserver på den
// synliga vyns frågetext-element är det generiska sättet att upptäcka nya frågor.
let qObserver = null;
let lastSpoken = '';
function startQuestionWatcher() {
    qObserver = new MutationObserver(() => {
        if (!state.ttsAuto) return;
        const q = questionText();
        if (q && q !== lastSpoken && !q.includes('?') !== false) {
            lastSpoken = q;
            olleSpeak(q);
        }
    });
    qObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function syncVisibility() {
    const w = document.getElementById('olle-guide');
    if (!w) return;
    const show = !!visibleExerciseView() && !document.body.classList.contains('focus-mode-active');
    w.classList.toggle('olle-hidden', !show);
    if (!show) clearHintPulse();
}

export function initOlle() {
    if (document.getElementById('olle-guide')) return;
    window.__olleReact = onFeedback;

    const wrap = document.createElement('div');
    wrap.id = 'olle-guide';
    wrap.className = 'olle-hidden';
    wrap.innerHTML = `
        <div id="olle-bubble" class="olle-bubble-hide"></div>
        <button onclick="olleTap()" id="olle-body" title="Olle — din mattevän">${owlSVG(getEquipped(), 'w-full h-full')}</button>`;
    document.body.appendChild(wrap);

    // håll utkik efter drawern — flytta Olle när den är öppen
    const drawer = document.getElementById('table-drawer');
    if (drawer) {
        new MutationObserver(() => {
            const open = !drawer.classList.contains('translate-x-full');
            wrap.classList.toggle('olle-shifted', open);
        }).observe(drawer, { attributes: true, attributeFilter: ['class'] });
    }

    // synlighet följer navigation: wrappa navigateTo (enklast och täcker alla vägar)
    const rawNav = window.navigateTo;
    if (rawNav && !rawNav.__olleWrapped) {
        const wrapped = function (...args) {
            const r = rawNav.apply(this, args);
            wrongStreak = 0;
            requestAnimationFrame(syncVisibility);
            return r;
        };
        wrapped.__olleWrapped = true;
        window.navigateTo = wrapped;
    }
    // fokusläge kan slås på mitt i en vy — observera body-klassen
    new MutationObserver(syncVisibility).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    startQuestionWatcher();
    syncVisibility();
}
