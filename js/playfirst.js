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
    if (key === 'frac-smash') startSmashIntro(card);
    if (key === 'mult-rows') startRowsIntro(card);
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



function startSmashIntro(card) {
    play = { kind: 'frac-smash', power: 0, pieces: 0, eaten: 0, phase: 'intro' };
    card.innerHTML = `
    <div class="play-wrap play-wrap-choco">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-10 px-4">
            <div class="text-6xl mb-4">🍫</div>
            <h2 class="text-2xl font-black text-amber-900 mb-2">Chokladkrossen</h2>
            <p class="text-amber-800 font-bold mb-1">Här är en hel chokladkaka — och en hammare!</p>
            <p class="text-amber-700 text-sm mb-6">Ladda hammaren med kraft, krossa kakan — och se vad som händer med bitarna. Du får mumsa också! 😋</p>
            <button onclick="smashBegin()" class="play-big-btn">Ge mig hammaren! 🔨</button>
        </div>
    </div>`;
    say('Chokladkrossen! Ladda hammaren, krossa kakan — och se vad som händer med bitarna!');
}

/* ---------- Chokladkrossen: bråk ---------- */
// Krossa kakan i lika stora bitar (nämnare!), mumsa bitar (täljare!).
// Upptäckterna: bitarna måste vara LIKA, fler bitar = mindre bitar,
// täljaren räknar, nämnaren bestäms av delningen.

export function smashBegin() {
    playSound('click');
    play = { kind: 'frac-smash', power: 0, pieces: 0, eaten: 0, phase: 'charge' };
    renderSmash();
    say('Tryck på hammaren för att ladda smällen — varje tryck ger kraft! Sen krossar du kakan!');
}

function fracName(n) {
    const names = { 2: 'halvor', 3: 'tredjedelar', 4: 'fjärdedelar', 5: 'femtedelar', 6: 'sjättedelar', 7: 'sjundedelar', 8: 'åttondelar' };
    return names[n] || `${n}-delar`;
}

function renderSmash() {
    const card = document.getElementById('play-card');
    const { power, pieces, eaten, phase } = play;
    let body = '';
    if (phase === 'charge') {
        body = `
        <div class="text-center px-4 pb-6">
            <div class="choco-whole"></div>
            <p class="text-amber-900 font-black text-lg mt-4 mb-1">En hel chokladkaka! 🍫</p>
            <div class="smash-power">${power > 0 ? `Kraft: <strong>${power}</strong> slag` : 'Tryck på hammaren!'}</div>
            <div class="flex gap-3 justify-center mt-4">
                <button onclick="smashCharge()" class="smash-hammer" ${power >= 8 ? 'disabled' : ''}>🔨</button>
                ${power >= 2 ? `<button onclick="smashIt()" class="play-big-btn">KROSSA! 💥</button>` : ''}
            </div>
            ${power >= 8 ? '<p class="text-amber-700 text-sm font-bold mt-2">Max kraft! Dags att krossa!</p>' : ''}
        </div>`;
    } else {
        const left = pieces - eaten;
        const pieceW = Math.min(90, Math.floor(460 / pieces));
        const piecesHtml = Array.from({ length: pieces }, (_, i) =>
            i < eaten
                ? `<div class="choco-piece choco-eaten" style="width:${pieceW}px"></div>`
                : `<button class="choco-piece" style="width:${pieceW}px" onclick="smashEat(this)"><span>1/${pieces}</span></button>`).join('');
        body = `
        <div class="text-center px-4 pb-5">
            <div class="smash-fraction" id="smash-fraction">
                ${eaten > 0 ? `<span class="sf-num">${eaten}</span><span class="sf-bar">/</span><span class="sf-den">${pieces}</span>` : `<span class="sf-hint">${pieces} ${fracName(pieces)} — alla lika stora!</span>`}
            </div>
            <div class="choco-pieces">${piecesHtml}</div>
            <p class="text-amber-800 text-sm font-bold mt-3">${eaten === 0 ? 'Mumsa bitar genom att trycka på dem! 😋' : left === 0 ? 'Du åt upp ALLA bitarna!' : `${left} bitar kvar — mumsa fler eller gå vidare!`}</p>
            ${eaten >= 1 ? `<button onclick="smashFinish()" class="play-big-btn mt-3">Vad blev det för bråk? 🤔</button>` : ''}
        </div>`;
    }
    card.innerHTML = `
    <div class="play-wrap play-wrap-choco">
        <button onclick="closePlay()" class="play-close">✕</button>
        <h2 class="text-xl font-black text-amber-900 text-center pt-5 pb-1">🍫 Chokladkrossen</h2>
        ${body}
    </div>`;
}

export function smashCharge() {
    if (!play || play.power >= 8) return;
    play.power += 1;
    playSound('click');
    renderSmash();
    const hammer = document.querySelector('.smash-hammer');
    hammer?.classList.add('smash-hammer-hit');
}

export function smashIt() {
    if (!play || play.power < 2) return;
    play.pieces = play.power;
    play.phase = 'smashed';
    playSound('correct');
    const n = play.pieces;
    say(`Kras! ${n} lika stora bitar! Varje bit är en ${fracName(n).replace(/ar$/, 'del')}. Mumsa i dig bitar genom att trycka på dem!`);
    renderSmash();
    const pieces = document.querySelector('.choco-pieces');
    pieces?.classList.add('choco-crashed');
}

export function smashEat() {
    if (!play || play.phase !== 'smashed') return;
    play.eaten += 1;
    playSound('click');
    renderSmash();
    const fracEl = document.getElementById('smash-fraction');
    fracEl?.classList.add('sf-pop');
    if (play.eaten === 1) say(`Du åt en bit — en ${fracName(play.pieces).replace(/ar$/, 'del')} av kakan!`);
    else if (play.eaten === play.pieces) say('Du åt upp hela kakan! Alla bitar!');
}

export function smashFinish() {
    playSound('fanfare');
    const { pieces, eaten } = play;
    const card = document.getElementById('play-card');
    const allEaten = eaten === pieces;
    card.innerHTML = `
    <div class="play-wrap play-wrap-choco">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-8 px-4">
            <div class="text-5xl mb-3">${allEaten ? '😋' : '🎉'}</div>
            <h2 class="text-2xl font-black text-amber-900 mb-4">Du upptäckte bråket!</h2>
            <div class="fusion-final-eq smash-final-frac"><span class="sf-num">${eaten}</span><span class="sf-bar-big">/</span><span class="sf-den">${pieces}</span></div>
            <div class="max-w-sm mx-auto text-left mt-4 mb-5 space-y-2">
                <p class="text-amber-900 font-bold text-sm">🔢 <strong>${pieces}:an</strong> (under strecket) berättar hur många <strong>lika stora delar</strong> kakan delades i — den kallas <strong>nämnaren</strong>.</p>
                <p class="text-amber-900 font-bold text-sm">😋 <strong>${eaten === 1 ? 'Ettan' : eaten + ':an'}</strong> (över strecket) berättar hur många bitar du åt — den kallas <strong>täljaren</strong>.</p>
                ${allEaten ? `<p class="text-emerald-800 font-bold text-sm">✨ Och du märkte väl: ${pieces}/${pieces} är SAMMA som en hel kaka!</p>` : ''}
            </div>
            <div class="flex flex-wrap gap-3 justify-center">
                <button onclick="smashAgain()" class="play-secondary-btn">Krossa igen 🔁</button>
                <button onclick="smashToPractice()" class="play-big-btn">Öva bråk på riktigt →</button>
            </div>
        </div>
    </div>`;
    say(`${eaten} av ${pieces} bitar! Nämnaren ${pieces} säger hur många delar kakan delades i. Täljaren ${eaten} hur många du åt. Du upptäckte bråket helt själv!`);
}

export function smashAgain() {
    playSound('click');
    smashBegin();
}

export function smashToPractice() {
    closePlay();
    window.setFracSubMode?.('frac');
    window.navigateTo?.('frac');
}


/* ---------- Radbygget: multiplikation ---------- */
// Bygg lika långa rader av prickar. Upptäckten: upprepad addition ÄR
// multiplikation — och när hela bygget vrids: samma prickar, men
// raderna och antalen byter plats! (kommutativiteten)

function startRowsIntro(card) {
    play = { kind: 'mult-rows', phase: 'intro' };
    card.innerHTML = `
    <div class="play-wrap play-wrap-rows">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-10 px-4">
            <div class="text-6xl mb-4">🔴</div>
            <h2 class="text-2xl font-black text-rose-900 mb-2">Radbygget</h2>
            <p class="text-rose-800 font-bold mb-1">Bygg rader med prickar — alla rader måste vara <strong>lika långa</strong>!</p>
            <p class="text-rose-700 text-sm mb-6">Hur många prickar blir det totalt? Och vad händer om du vrider hela bygget?</p>
            <button onclick="rowsBegin()" class="play-big-btn play-big-btn-rose">Börja bygga! 🖐️</button>
        </div>
    </div>`;
    say('Radbygget! Bygg rader med prickar — alla rader ska vara lika långa. Vad händer om du vrider hela bygget?');
}

export function rowsBegin() {
    playSound('click');
    play.perRow = 3 + Math.floor(Math.random() * 3); // 3–5 prickar per rad
    play.rows = 0;
    play.flipped = false;
    play.phase = 'build';
    renderRows();
    say(`Varje rad får ${play.perRow} prickar. Tryck på plusknappen för att lägga till en rad!`);
}

function renderRows() {
    const card = document.getElementById('play-card');
    const { perRow, rows, flipped } = play;
    const total = perRow * rows;
    const cols = flipped ? rows : perRow;
    const rowsCount = flipped ? perRow : rows;
    const rowsHtml = Array.from({ length: rowsCount }, () =>
        `<div class="rows-row">${'<div class="rows-dot"></div>'.repeat(cols)}</div>`).join('');
    const canAdd = rows < 6;
    const canFlip = rows >= 2;
    const additionStr = rows > 0 ? Array(rows).fill(flipped ? rows : perRow).join(' + ') : '';
    const body = `
    <div class="text-center px-4 pb-5">
        <div class="rows-equation">
            ${rows === 0 ? '<span class="text-rose-700 text-sm font-bold">Lägg till din första rad!</span>'
                : flipped
                    ? `<span class="fe-part fe-rod">${rowsCount} × ${cols}</span><span class="fe-op">=</span><span class="fe-part fe-total">${total}</span>`
                    : rows === 1
                        ? `<span class="fe-part fe-one">${perRow}</span>`
                        : `<span class="fe-add">${additionStr}</span><span class="fe-op">=</span><span class="fe-part fe-total">${total}</span><span class="rows-mult-hint">det är ju <strong>${rows} × ${perRow}</strong>!</span>`}
        </div>
        <div class="rows-grid ${flipped ? 'rows-grid-flip' : ''}">${rowsHtml}</div>
        <div class="flex gap-3 justify-center mt-4 flex-wrap">
            ${canAdd ? `<button onclick="rowsAdd()" class="play-secondary-btn rows-add-btn">＋ Lägg till rad (${perRow} prickar)</button>` : ''}
            ${canFlip ? `<button onclick="rowsFlip()" class="play-secondary-btn">🔄 Vrid bygget!</button>` : ''}
        </div>
        ${rows >= 3 ? `<div class="mt-4"><button onclick="rowsFinish()" class="play-big-btn play-big-btn-rose">Vad upptäckte jag? 🤔</button></div>` : ''}
    </div>`;
    card.innerHTML = `
    <div class="play-wrap play-wrap-rows">
        <button onclick="closePlay()" class="play-close">✕</button>
        <h2 class="text-xl font-black text-rose-900 text-center pt-5 pb-1">🔴 Radbygget</h2>
        ${body}
    </div>`;
}

export function rowsAdd() {
    if (!play || play.rows >= 6) return;
    play.rows += 1;
    play.flipped = false;
    playSound('click');
    renderRows();
    const last = document.querySelector('.rows-row:last-child');
    last?.classList.add('rows-row-pop');
}

export function rowsFlip() {
    play.flipped = !play.flipped;
    playSound('correct');
    renderRows();
    const grid = document.querySelector('.rows-grid');
    grid?.classList.add('rows-grid-spin');
    if (play.flipped) say(`Titta! Samma prickar — men nu är det ${play.perRow} rader med ${play.rows} i varje. Det blev samma antal!`);
}

export function rowsFinish() {
    playSound('fanfare');
    const { perRow, rows } = play;
    const total = perRow * rows;
    const card = document.getElementById('play-card');
    card.innerHTML = `
    <div class="play-wrap play-wrap-rows">
        <button onclick="closePlay()" class="play-close">✕</button>
        <div class="text-center py-8 px-4">
            <div class="text-5xl mb-3">🎉</div>
            <h2 class="text-2xl font-black text-rose-900 mb-4">Du upptäckte multiplikationen!</h2>
            <div class="fusion-final-eq" style="color:#881337">
                <span class="fe-part fe-rod">${rows} × ${perRow}</span> =
                <span class="fe-part fe-rod">${perRow} × ${rows}</span> =
                <span class="fe-part fe-total">${total}</span>
            </div>
            <div class="max-w-sm mx-auto text-left mt-4 mb-5 space-y-2">
                <p class="text-rose-900 font-bold text-sm">➕ Att lägga <strong>${perRow} + ${perRow} + ${perRow}…</strong> ${rows} gånger är tröttsamt — multiplikation är genvägen: <strong>${rows} × ${perRow}</strong>!</p>
                <p class="text-rose-900 font-bold text-sm">🔄 Och du såg det med egna ögon: <strong>${rows} × ${perRow}</strong> och <strong>${perRow} × ${rows}</strong> är SAMMA antal — bara bygget som vridits!</p>
            </div>
            <div class="flex flex-wrap gap-3 justify-center">
                <button onclick="rowsAgain()" class="play-secondary-btn">Bygg igen 🔁</button>
                <button onclick="rowsToPractice()" class="play-big-btn play-big-btn-rose">Öva multiplikation →</button>
            </div>
        </div>
    </div>`;
    say(`${rows} gånger ${perRow} är samma som ${perRow} gånger ${rows} — alltid ${total}! Du upptäckte multiplikationens stora hemlighet!`);
}

export function rowsAgain() {
    playSound('click');
    rowsBegin();
}

export function rowsToPractice() {
    closePlay();
    window.navigateTo?.('mult');
}
