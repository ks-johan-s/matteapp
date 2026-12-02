// js/playfirst.js — "Leka först": interaktiva manipulativ före symbolerna.
// Piaget/Synthesis-principen: barnet agerar, upptäcker orsak→verkan själv,
// och symbolerna läggs på först när den kroppsliga förståelsen sitter.
import { state, playSound } from './core.js';
import { olleSpeak } from './olle.js';

let play = null; // aktiv aktivitets-state

export function playExplore(key) {
    playSound('click');
    const overlay = document.getElementById('play-overlay');
    const card = document.getElementById('play-card');
    if (!overlay || !card) return;
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (key === 'pv-fusion') startFusion(card);
}

export function closePlay() {
    play = null;
    document.getElementById('play-overlay')?.classList.add('hidden');
    document.body.style.overflow = '';
    playSound('click');
}

function say(text) {
    // lek-läget är tänkt för unga barn — instruktioner läses alltid upp
    if (state.soundOn) olleSpeak(text);
}

/* ---------- Pricksmältan: platsvärde ---------- */

function startFusion(card) {
    const total = 23 + Math.floor(Math.random() * 26); // 23–48
    play = { kind: 'pv-fusion', total, loose: total, tray: 0, rods: 0, phase: 'intro' };
    card.innerHTML = `
    <div class="play-wrap">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-10 px-4">
            <div class="text-6xl mb-4">🟣</div>
            <h2 class="text-2xl font-black text-indigo-900 mb-2">Pricksmältan</h2>
            <p class="text-indigo-700 font-bold mb-1">Här finns <strong>${total} prickar</strong> — och en magisk smältdegel!</p>
            <p class="text-indigo-600 text-sm mb-6">Samla prickarna i degeln. När den blir full händer något speciellt…</p>
            <button onclick="fusionBegin()" class="play-big-btn">Börja samla! 🖐️</button>
        </div>
    </div>`;
    say(`Pricksmältan! Här finns ${total} prickar och en magisk smältdegel. Samla prickarna i degeln — när den blir full händer något speciellt!`);
}

export function fusionBegin() {
    playSound('click');
    play.phase = 'collect';
    renderFusion();
}

function renderFusion() {
    const card = document.getElementById('play-card');
    const { total, loose, tray, rods } = play;
    const onesNow = loose + tray;
    const looseDots = Array.from({ length: loose }, (_, i) =>
        `<button class="fusion-dot" style="--jtx:${(i * 37) % 13 - 6}px;--jty:${(i * 53) % 11 - 5}px" onclick="fusionTap(this)"></button>`).join('');
    const slots = Array.from({ length: 10 }, (_, i) =>
        `<div class="fusion-slot ${i < tray ? 'filled' : ''}" data-slot="${i}"></div>`).join('');
    const rodsHtml = Array.from({ length: rods }, () => `<div class="fusion-rod">${'<span></span>'.repeat(10)}</div>`).join('');
    const canFinish = rods >= 1 && loose === 0;
    card.innerHTML = `
    <div class="play-wrap">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="fusion-bank">
            <div class="fusion-rods">${rodsHtml || '<span class="text-xs text-indigo-400 font-bold">tiostavar hamnar här</span>'}</div>
            <div class="fusion-equation">
                ${rods > 0 ? `<span class="fe-part fe-rod">${rods}×10</span><span class="fe-op">+</span>` : ''}
                <span class="fe-part fe-one">${onesNow}</span>
                ${rods > 0 ? `<span class="fe-op">=</span><span class="fe-part fe-total">${rods * 10 + onesNow}</span>` : ''}
            </div>
        </div>
        <div class="fusion-playground" id="fusion-playground">
            ${looseDots || '<span class="text-xs text-slate-400 font-bold italic">tomt här!</span>'}
        </div>
        <div class="fusion-tray-wrap">
            <div class="fusion-tray" id="fusion-tray">
                <div class="fusion-slots">${slots}</div>
                <div class="fusion-tray-label">${tray}/10 i degeln</div>
            </div>
        </div>
        ${canFinish ? `<div class="text-center pb-4"><button onclick="fusionFinish()" class="play-big-btn">Klart! Vad blev det? 🎉</button></div>` : ''}
    </div>`;
}

export function fusionTap(dotEl) {
    if (!play || play.phase !== 'collect' || play.tray >= 10 || dotEl.dataset.busy) return;
    dotEl.dataset.busy = '1';
    playSound('click');
    const slotRect = document.querySelector(`.fusion-slot[data-slot="${play.tray}"]`)?.getBoundingClientRect();
    if (!slotRect) return;
    // pricken flyger till sin plats i degeln
    const r = dotEl.getBoundingClientRect();
    const ghost = dotEl.cloneNode();
    ghost.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:100;pointer-events:none;margin:0;transition:left .4s ease,top .4s ease,transform .4s ease`;
    document.body.appendChild(ghost);
    dotEl.style.visibility = 'hidden';
    requestAnimationFrame(() => {
        ghost.style.left = slotRect.left + 'px';
        ghost.style.top = slotRect.top + 'px';
        ghost.style.transform = 'scale(0.9)';
    });
    setTimeout(() => {
        ghost.remove();
        play.loose -= 1;
        play.tray += 1;
        if (play.tray >= 10) fuse();
        else renderFusion();
    }, 410);
}

function fuse() {
    play.phase = 'fusing';
    const tray = document.getElementById('fusion-tray');
    tray?.classList.add('fusion-tray-flash');
    playSound('correct');
    say('Tio prickar! Titta — de smälter ihop till en tiostav!');
    setTimeout(() => {
        play.rods += 1;
        play.tray = 0;
        play.phase = 'collect';
        renderFusion();
        const rodsEl = document.querySelector('.fusion-rods .fusion-rod:last-child');
        rodsEl?.classList.add('fusion-rod-pop');
        // upptäckten första gången är viktigast — låt den landa
        if (play.rods === 1) say('En tiostav! Tio prickar blev EN stav. Fortsätt smälta!');
    }, 900);
}

export function fusionFinish() {
    playSound('fanfare');
    const { total, rods } = play;
    const ones = total - rods * 10;
    play.phase = 'done';
    const card = document.getElementById('play-card');
    const rodsHtml = Array.from({ length: rods }, () => `<div class="fusion-rod">${'<span></span>'.repeat(10)}</div>`).join('');
    const onesHtml = Array.from({ length: ones }, () => `<div class="fusion-dot fusion-dot-small"></div>`).join('');
    card.innerHTML = `
    <div class="play-wrap">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-8 px-4">
            <div class="text-5xl mb-3">🎉</div>
            <h2 class="text-2xl font-black text-indigo-900 mb-4">Du upptäckte platsvärdet!</h2>
            <div class="fusion-final-visual">
                <div class="fusion-rods justify-center">${rodsHtml}</div>
                <div class="flex flex-wrap gap-1 justify-center max-w-[120px]">${onesHtml}</div>
            </div>
            <div class="fusion-final-eq">
                <span class="fe-part fe-total">${total}</span> =
                <span class="fe-part fe-rod">${rods} tiotal</span> +
                <span class="fe-part fe-one">${ones} ental</span>
            </div>
            <p class="text-indigo-600 text-sm font-bold mb-6 mt-3">Siffrans plats bestämmer vad den är värd — det är hela hemligheten med vårt talsystem!</p>
            <div class="flex flex-wrap gap-3 justify-center">
                <button onclick="fusionAgain()" class="play-secondary-btn">Lek igen 🔁</button>
                <button onclick="fusionToPractice()" class="play-big-btn">Öva platsvärde på riktigt →</button>
            </div>
        </div>
    </div>`;
    say(`${total} är ${rods} tiotal och ${ones} ental! Du upptäckte platsvärdet helt själv!`);
}

export function fusionAgain() {
    const card = document.getElementById('play-card');
    if (card) startFusion(card);
}

export function fusionToPractice() {
    closePlay();
    window.setAddSubOp?.('add');
    window.setAddSubMode?.('pv');
    window.navigateTo?.('addsub');
}
