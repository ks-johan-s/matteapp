// js/tour.js — första-gången-guide: spotlight-visning av appens verktyg.
// Olle är guiden (avatar + pratbubbla-känsla). Visas automatiskt första
// besöket, kan startas om från inställningsmenyn.
import { playSound, state } from './core.js';
import { owlSVG } from './owl.js';
import { getEquipped } from './starshop.js';
import { olleSpeak } from './olle.js';

let tour = null;

const STEPS = [
    {
        target: null,
        title: 'Välkommen till MatteÄventyret! 🎉',
        text: 'Jag är Olle — din mattevän! Jag följer med när du räknar, hejar när det går bra och hjälper när det känns klurigt. Låt mig visa dig runt!'
    },
    {
        target: '#diff-easy',
        title: 'Svårighetsgrad 🌱⭐🚀',
        text: 'Här uppe väljer du hur kluriga uppgifterna ska vara. Börja på Lätt — du kan alltid byta när det börjar kännas enkelt!'
    },
    {
        target: '.gamification-badge',
        title: 'Stjärnor och eld ⭐🔥',
        text: 'Räknar du rätt samlar du stjärnor — och elden visar hur många du klarat i rad! Stjärnorna kan du byta mot roliga saker till mig i Stjärnbutiken. Tryck på märket för att titta!'
    },
    {
        target: '#scratchpad-toggle-btn',
        title: 'Kladdblocket ✍️',
        text: 'Vissa tal vill man räkna på papper! Här får du ett ritblock med linjerat rutnät — rita, skriv och räkna precis som på riktigt papper.'
    },
    {
        target: 'button[onclick="toggleTableDrawer()"]',
        title: 'Multiplikationstabellen 📊',
        text: 'Kör fast på en multiplikation? Här gömmer sig hela tabellen — och den visar hur man kan tänka, inte bara svaret!'
    },
    {
        target: '#settings-btn',
        title: 'Inställningar ⚙️',
        text: 'Här styr du ljudet, om jag ska läsa upp frågorna högt, och det lugna fokusläget. Vill du se den här visningen igen finns den här inne!'
    },
    {
        target: null,
        title: 'Nu kör vi! 🚀',
        text: 'Välj vad du vill träna på hemskärmen — eller följ Kunskapsvägarna om du vill ha en färdig stig. Jag hänger med hela vägen!'
    }
];

export function startTour() {
    if (tour) return;
    playSound('click');
    window.navigateTo?.('home');
    closeSettingsIfOpen();
    tour = { idx: 0 };
    const wrap = document.createElement('div');
    wrap.id = 'tour-overlay';
    wrap.innerHTML = `
        <div id="tour-dim"></div>
        <div id="tour-ring"></div>
        <div id="tour-card">
            <div id="tour-avatar">${owlSVG(getEquipped())}</div>
            <div id="tour-content">
                <div id="tour-title"></div>
                <div id="tour-text"></div>
                <div id="tour-controls">
                    <button id="tour-skip" onclick="endTour()">Hoppa över</button>
                    <span id="tour-progress"></span>
                    <button id="tour-next" onclick="tourNext()"></button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(wrap);
    renderTourStep();
}

function closeSettingsIfOpen() {
    document.getElementById('settings-menu')?.classList.add('hidden');
}

export function endTour() {
    playSound('click');
    document.getElementById('tour-overlay')?.remove();
    tour = null;
    localStorage.setItem('tourSeen', '1');
    window.speechSynthesis?.cancel();
}

export function tourNext() {
    if (!tour) return;
    playSound('click');
    tour.idx += 1;
    if (tour.idx >= STEPS.length) { endTour(); return; }
    renderTourStep();
}

function renderTourStep() {
    const step = STEPS[tour.idx];
    const ring = document.getElementById('tour-ring');
    const card = document.getElementById('tour-card');
    const last = tour.idx === STEPS.length - 1;

    document.getElementById('tour-title').textContent = step.title;
    document.getElementById('tour-text').textContent = step.text;
    document.getElementById('tour-progress').textContent = `${tour.idx + 1} / ${STEPS.length}`;
    document.getElementById('tour-next').textContent = last ? 'Klart! 🎉' : 'Nästa →';
    document.getElementById('tour-skip').style.visibility = last ? 'hidden' : 'visible';

    document.getElementById('tour-overlay').classList.toggle('tour-has-target', !!step.target);
    if (step.target) {
        const el = document.querySelector(step.target);
        if (el) {
            const r = el.getBoundingClientRect();
            const pad = 8;
            ring.style.display = 'block';
            ring.style.left = (r.left - pad) + 'px';
            ring.style.top = (r.top - pad) + 'px';
            ring.style.width = (r.width + pad * 2) + 'px';
            ring.style.height = (r.height + pad * 2) + 'px';
            // tooltipen under målet om det får plats, annars ovanför
            const cardH = 190;
            let top = r.bottom + 14;
            if (top + cardH > innerHeight) top = Math.max(10, r.top - cardH - 14);
            card.style.top = top + 'px';
            card.style.left = Math.max(12, Math.min(innerWidth - 380, r.left + r.width / 2 - 180)) + 'px';
            card.classList.remove('tour-centered');
        }
    } else {
        ring.style.display = 'none';
        card.classList.add('tour-centered');
        card.style.top = '50%';
        card.style.left = '50%';
    }
    // Olle berättar steget om autouppläsning är på — eller alltid första steget?
    // nej, återhållsam: bara om eleven valt uppläsning
    if (window.state?.ttsAuto) olleSpeak(step.title + '. ' + step.text);
}

// autostart vid allra första besöket
export function maybeAutoStartTour() {
    if (!localStorage.getItem('tourSeen')) {
        // låt appen ladda klart först så headern hinner renderas — men ryck
        // aldrig ur en elev som redan hunnit sätta igång med något!
        setTimeout(() => {
            const onHome = !state.currentView || state.currentView === 'home';
            if (!tour && onHome) startTour();
        }, 1200);
    }
}
