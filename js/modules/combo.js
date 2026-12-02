// js/modules/combo.js — autogenererad av split.py från original.html
import { addReward, playSound, resetStreak, state } from '../core.js';
import { setHintSteps } from '../hints.js';
import { formatFractionHTML, randInt, showFeedback, shuffleArray, styleNumbersIn } from '../utils.js';
import { divStackHTML } from '../visuals.js';

export function setComboHands(on) {
    playSound('click');
    state.comboHands = !!on;
    const btn = document.getElementById('combo-hands-btn');
    if (btn) btn.className = 'px-3 py-1 rounded-xl text-xs sm:text-sm font-extrabold ' +
        (state.comboHands ? 'bg-indigo-600 text-white' : 'bg-white border border-indigo-200 text-slate-700');
    generateComboQuestion();
}

/* =============================================================
   9. MODUL 6: BRÅK AV ANTAL
============================================================== */
// Varje fråga får ett slumpat föremål – annars blir modulen enformig.
const COMBO_ITEMS = [
    { emoji: '🍎', noun: 'äpplen' },
    { emoji: '🍊', noun: 'apelsiner' },
    { emoji: '🍓', noun: 'jordgubbar' },
    { emoji: '🍪', noun: 'kakor' },
    { emoji: '🧁', noun: 'muffins' },
    { emoji: '🍬', noun: 'godisbitar' },
    { emoji: '⚽', noun: 'bollar' },
    { emoji: '🎈', noun: 'ballonger' },
    { emoji: '🌼', noun: 'blommor' },
    { emoji: '🐟', noun: 'fiskar' },
    { emoji: '🐤', noun: 'kycklingar' },
    { emoji: '⭐', noun: 'stjärnor' },
    { emoji: '🚗', noun: 'bilar' },
    { emoji: '🍒', noun: 'körsbär' },
];
const COMBO_NAMES = ['Kalle', 'Sara', 'Leo', 'Lisa', 'Maja', 'Amir', 'Elin', 'Omar', 'Freja', 'Iris', 'Nils', 'Vera'];

// Frågeskinnen: ren fråga eller liten berättelse. Visualerna varierar
// också: färdigdelade högar (lättast), en odelad bricka, eller inget
// alls (svårast) – annars kan eleven bara räkna de markerade utan att
// göra bråktänket.
function comboQuestionText(num, den, total, item, story) {
    const frac = formatFractionHTML(num, den);
    if (!story) return `Hur mycket är ${frac} av <strong>${total}</strong> ${item.noun}?`;
    const n1 = COMBO_NAMES[randInt(0, COMBO_NAMES.length - 1)];
    let n2 = COMBO_NAMES[randInt(0, COMBO_NAMES.length - 1)];
    if (n2 === n1) n2 = COMBO_NAMES[(COMBO_NAMES.indexOf(n1) + 1) % COMBO_NAMES.length];
    const templates = [
        `${n1} har ${total} ${item.noun} och ger ${frac} av dem till ${n2}.<br>Hur många ${item.noun} får ${n2}?`,
        `${n1} köpte ${total} ${item.noun} i affären. ${n1} bjöd ${n2} på ${frac} av dem.<br>Hur många ${item.noun} fick ${n2}?`,
        `På hyllan står ${total} ${item.noun}. ${n1} tar ${frac} av dem till picknicken.<br>Hur många ${item.noun} tar ${n1}?`,
    ];
    return templates[randInt(0, templates.length - 1)];
}
export function generateComboQuestion() {
    document.getElementById('combo-feedback').classList.add('hidden');
    document.getElementById('combo-next-wrap').classList.add('hidden');

    const isHard = state.difficulty === 'hard';
    const den = isHard ? [5, 6, 7, 8, 9, 10][randInt(0, 5)] : [2, 3, 4, 5][randInt(0, 3)];
    const num = state.difficulty === 'easy' ? 1 : randInt(isHard ? 2 : 1, den - 1);
    const perPile = isHard ? randInt(5, 11) : randInt(2, 4);
    const total = den * perPile;
    const answer = num * perPile;

    const modeToggle = document.getElementById('combo-mode-choice');
    if (modeToggle) modeToggle.parentElement.classList.remove('hidden');

    if (state.comboHands) {
        // CPA-läge: fas 1 – fördela alla lika, fas 2 – markera num högar.
        const item = COMBO_ITEMS[randInt(0, COMBO_ITEMS.length - 1)];
        state.currentCombo = { num, den, total, perPile, answer, item, hands: { piles: Array(den).fill(0), history: [], taken: new Set(), phase: 'dist' } };
        if (modeToggle) modeToggle.parentElement.classList.add('hidden');
        document.getElementById('combo-options').classList.add('hidden');
        document.getElementById('combo-type-wrap').classList.add('hidden');
        setHintSteps('combo', [
            `<p><strong>Fas 1:</strong> Klicka på högarna och dela ut <strong>en i taget</strong> – varv efter varv tills brickan är tom. Alla högar ska få lika många!</p>`,
            `<p><strong>Fas 2:</strong> När högar är lika, klicka på <strong>${num} högar</strong> för att "ta" ${formatFractionHTML(num, den)} av ${total}!</p>`
        ]);
        renderComboHands();
        return;
    }

    const item = COMBO_ITEMS[randInt(0, COMBO_ITEMS.length - 1)];
    const visual = state.difficulty === 'easy' ? 'piles'
        : state.difficulty === 'medium' ? (Math.random() < 0.5 ? 'piles' : 'tray')
        : (Math.random() < 0.5 ? 'tray' : 'none');

    // Baklängesriktningen: delen är känd, HELHETEN ska hittas.
    // "8 basketbollar är 1/4 av alla bollar i säcken — hur många finns det totalt?"
    const inverse = Math.random() < (state.difficulty === 'easy' ? 0.3 : 0.45);
    if (inverse) {
        const part = num * perPile;   // det är den KÄNDA delen (framåtriktningens svar)
        const whole = total;          // och totalen är nu det okända svaret
        const frac = formatFractionHTML(num, den);
        state.currentCombo = { num, den, total, perPile, answer: whole, part, item, inverse: true };

        const invTemplates = [
            `<strong>${part}</strong> ${item.noun} är ${frac} av alla ${item.noun} i säcken.<br>Hur många ${item.noun} finns det i säcken totalt?`,
            `I lådan finns det ${item.noun}. <strong>${part}</strong> av dem utgör ${frac} av alla.<br>Hur många ${item.noun} finns det i lådan?`,
            `<strong>${part}</strong> ${item.noun} utgör ${frac} av hela samlingen.<br>Hur många ${item.noun} finns det i samlingen?`
        ];
        document.getElementById('combo-question-text').innerHTML = invTemplates[randInt(0, invTemplates.length - 1)];

        // Visual: de num kända högarna är öppna och räknbara, resten är mystiska ❓
        let pilesHtml = '';
        for (let p = 0; p < den; p++) {
            const isKnown = p < num;
            const itemsDisplay = perPile <= 6 ? item.emoji.repeat(perPile) : `${item.emoji} × ${perPile}`;
            pilesHtml += isKnown ? `
                <div class="pile-pop px-3 py-2 rounded-2xl border-2 bg-indigo-100 border-indigo-400" style="animation-delay:${p * 110}ms">
                    <div class="text-base sm:text-lg font-display font-bold text-slate-900">${itemsDisplay}</div>
                    <div class="text-[11px] font-extrabold text-indigo-900">Hög ${p + 1} – ${perPile} st</div>
                </div>` : `
                <div class="pile-pop px-3 py-2 rounded-2xl border-2 border-dashed bg-slate-50 border-slate-300" style="animation-delay:${p * 110}ms">
                    <div class="text-base sm:text-lg font-display font-bold text-slate-300">❓</div>
                    <div class="text-[11px] font-extrabold text-slate-400">Hög ${p + 1} – okänd!</div>
                </div>`;
        }
        document.getElementById('combo-visual-container').innerHTML = `
            <div class="flex flex-wrap justify-center gap-3">${pilesHtml}</div>
            <div class="text-xs font-extrabold text-indigo-900 mt-2">Vi vet att ${num} ${num === 1 ? 'hög' : 'högar'} har ${part} st sammanlagt — men ALLA högar är lika stora!</div>`;

        const unitHint = num === 1
            ? `<p><strong>Steg 1:</strong> ${part} st är <strong>en enda del</strong> — varje hög har alltså <strong>${perPile} st</strong>!</p>`
            : `<p><strong>Steg 1:</strong> ${part} st är <strong>${num} delar</strong> — varje del (hög) är ${part} ÷ ${num} = <strong>${perPile} st</strong>!</p>`;
        setHintSteps('combo', [
            `<p>Högar är alltid <strong>lika stora</strong> — annars vore det inte ${frac}! De ${num} öppna högarna berättar hur stor varje hög är.</p>`,
            unitHint,
            `<p><strong>Steg 2:</strong> helheten är alla <strong>${den} högar</strong>: ${den} × ${perPile} = <strong>${whole} st</strong>!</p>`
        ]);

        // Fällor: plus-fällan (lägg till nämnaren!), glömda divisionen (part × den), delen själv
        const invTrapFeedback = {};
        const addTrap = part + den;
        invTrapFeedback[addTrap] = `🪤 Man kan inte bara lägga till ${den}! Tänk i högar: varje hög har ${perPile} st och det finns ${den} högar — multiplicera!`;
        if (num > 1) {
            const mulTrap = part * den;
            invTrapFeedback[mulTrap] = `🪤 Nästan — men ${part} är ${num} delar, inte EN del! Räkna först ut vad en enda del är: ${part} ÷ ${num} = ${perPile}.`;
        }
        invTrapFeedback[part] = `🪤 ${part} är ju delen vi redan vet — frågan är hur många det finns <strong>totalt</strong>!`;
        const invTraps = new Set([addTrap, part, whole - perPile, whole + perPile]);
        if (num > 1) invTraps.add(part * den);
        invTraps.delete(whole);
        const invTrapArr = [...new Set([...invTraps])].filter(v => v > 0);
        // Vid små nämnare kolliderar fällor ibland med svaret — toppa upp med närliggande
        for (const f of [whole + perPile + den, whole * 2, Math.max(2, whole - perPile - 1), part + den + 2]) {
            if (invTrapArr.length >= 3) break;
            if (f > 0 && f !== whole && !invTrapArr.includes(f)) invTrapArr.push(f);
        }
        while (invTrapArr.length > 3) invTrapArr.splice(randInt(0, invTrapArr.length - 1), 1);

        const optsEl = document.getElementById('combo-options');
        const typeEl = document.getElementById('combo-type-wrap');
        if (state.inputModes.combo === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            const shuffled = shuffleArray([whole, ...invTrapArr]);
            state.currentCombo.choices = shuffled;
            state.currentCombo.trapFeedback = invTrapFeedback;
            optsEl.innerHTML = shuffled.map(v => `
                <button onclick="checkComboChoice(${v})" class="btn-3d bg-white hover:bg-indigo-50 border-3 border-indigo-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                    ${v} st
                </button>`).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            state.currentCombo.trapFeedback = invTrapFeedback;
            const inp = document.getElementById('combo-type-input');
            inp.value = '';
            inp.focus();
        }
        return;
    }

    const story = state.difficulty === 'easy' ? Math.random() < 0.3 : Math.random() < 0.55;
    state.currentCombo = { num, den, total, perPile, answer, item, visual };
    document.getElementById('combo-question-text').innerHTML = comboQuestionText(num, den, total, item, story);

    if (visual === 'piles') {
        let pilesHtml = '';
        for (let p = 0; p < den; p++) {
            const isTaken = p < num;
            const itemsDisplay = perPile <= 6 ? item.emoji.repeat(perPile) : `${item.emoji} × ${perPile}`;
            pilesHtml += `
                <div class="pile-pop px-3 py-2 rounded-2xl border-2 ${isTaken ? 'bg-indigo-100 border-indigo-400' : 'bg-slate-50 border-slate-200 opacity-75'}" style="animation-delay:${p * 110}ms">
                    <div class="text-base sm:text-lg font-display font-bold text-slate-900">${itemsDisplay}</div>
                    <div class="text-[11px] font-extrabold ${isTaken ? 'text-indigo-900' : 'text-slate-500'}">Hög ${p + 1} (${perPile} st)</div>
                </div>
            `;
        }
        document.getElementById('combo-visual-container').innerHTML = pilesHtml;
    } else if (visual === 'tray') {
        const itemsDisplay = total <= 20 ? item.emoji.repeat(total) : `${item.emoji} × ${total}`;
        document.getElementById('combo-visual-container').innerHTML = `
            <div class="pile-pop inline-block bg-amber-50 border-2 border-amber-300 rounded-2xl px-4 py-3">
                <div class="text-xl sm:text-2xl leading-relaxed max-w-md">${itemsDisplay}</div>
                <div class="text-[11px] font-extrabold text-amber-900 mt-0.5">${total} ${item.noun} – ännu inte uppdelade!</div>
            </div>`;
    } else {
        document.getElementById('combo-visual-container').innerHTML = '';
    }

    setHintSteps('combo', [
        `<p><strong>Steg 1:</strong> Dela upp alla <strong>${total} ${item.noun}</strong> i <strong>${den} lika högar</strong> (${divStackHTML(total, den)} = <strong>${perPile} st</strong> i varje hög).</p>`,
        `<p><strong>Steg 2:</strong> Vi ska ta <strong>${num}</strong> sådana högar: <strong>${num} × ${perPile} = ${answer} st</strong>!</p>`
    ]);

    const optsEl = document.getElementById('combo-options');
    const typeEl = document.getElementById('combo-type-wrap');
    if (state.inputModes.combo === 'choice') {
        optsEl.classList.remove('hidden');
        typeEl.classList.add('hidden');
        const set = new Set([answer]);
        while (set.size < 4) {
            const cand = answer + [-perPile, perPile, -2, 2, 1, -1][randInt(0, 5)];
            if (cand > 0 && cand <= total) set.add(cand);
        }
        optsEl.innerHTML = shuffleArray([...set]).map(v => `
            <button onclick="checkComboChoice(${v})" class="btn-3d bg-white hover:bg-indigo-50 border-3 border-indigo-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                ${v} st
            </button>
        `).join('');
    } else {
        optsEl.classList.add('hidden');
        typeEl.classList.remove('hidden');
        const inp = document.getElementById('combo-type-input');
        inp.value = '';
        inp.focus();
    }
}

export function checkComboChoice(val) {
    if (!document.getElementById('combo-next-wrap').classList.contains('hidden')) return;
    const { answer } = state.currentCombo;
    if (val === answer) {
        addReward(1);
        showFeedback('combo-feedback', true, `🎉 Rätt! Svaret är ${answer} st!`);
        document.getElementById('combo-next-wrap').classList.remove('hidden');
    } else {
        resetStreak();
        const cur = state.currentCombo;
        const trapMsg = cur.trapFeedback && cur.trapFeedback[val];
        const generic = cur.inverse
            ? '🤔 Tänk på att alla högar är lika stora — hur många högar finns det totalt?'
            : '🤔 Räkna hur många som ligger i de markerade högarna!';
        showFeedback('combo-feedback', false, trapMsg || generic);
    }
}

export function checkComboTyped() {
    const val = parseInt(document.getElementById('combo-type-input').value, 10);
    if (isNaN(val)) return;
    checkComboChoice(val);
}

// Dela själv-läget (CPA): fas 1 fördela lika, fas 2 markera num högar.
function renderComboHands() {
    const cur = state.currentCombo;
    const h = cur.hands;
    const left = cur.total - h.piles.reduce((s, n) => s + n, 0);
    const qEl = document.getElementById('combo-question-text');

    if (h.phase === 'dist') {
        qEl.innerHTML = `Dela ut <strong>${cur.total}</strong> ${emoji} mellan <strong>${cur.den} högar</strong> – alla ska få lika många!`;
    } else {
        const takenItems = [...h.taken].reduce((s, i) => s + h.piles[i], 0);
        qEl.innerHTML = `Klicka på <strong>${cur.num}</strong> ${cur.num === 1 ? 'hög' : 'högar'} för att ta ${formatFractionHTML(cur.num, cur.den)} av ${cur.total}.<br><span class="text-indigo-600">Valt: ${h.taken.size} ${h.taken.size === 1 ? 'hög' : 'högar'} = ${takenItems} ${emoji}</span>`;
    }
    styleNumbersIn(qEl);

    const emoji = cur.item ? cur.item.emoji : '🍎';
    const trayHtml = h.phase === 'dist' ? `
        <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 mb-3">
            <div class="text-xs font-extrabold text-amber-900 mb-1">🧺 Brickan – ${left} kvar att dela ut:</div>
            <div class="text-xl sm:text-2xl leading-relaxed">${left > 0
                ? emoji.repeat(Math.min(left, 20)) + (left > 20 ? ` <span class="text-sm font-extrabold">× ${left}</span>` : '')
                : '<span class="text-sm font-extrabold text-emerald-700">Tom – alla är utdelade! ✓</span>'}</div>
        </div>` : '';

    const pilesHtml = h.piles.map((n, i) => {
        const taken = h.taken.has(i);
        return `
            <button onclick="comboHandsClick(${i})" class="btn-3d border-2 rounded-2xl px-4 py-3 min-w-[84px] ${taken ? 'bg-indigo-500 border-indigo-700' : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-300'}">
                <div class="text-lg min-h-[1.6em] ${taken ? 'text-white' : ''}">${n > 0
                    ? emoji.repeat(Math.min(n, 8)) + (n > 8 ? `<span class="text-xs font-extrabold"> ×${n}</span>` : '')
                    : '<span class="text-slate-300 font-extrabold">+</span>'}</div>
                <div class="text-[11px] font-extrabold ${taken ? 'text-indigo-100' : 'text-indigo-900'}">${taken ? '✓ Tagits!' : `Hög ${i + 1}: ${n} st`}</div>
            </button>`;
    }).join('');

    const footer = h.phase === 'dist' ? `
        <div class="flex justify-center gap-3 mt-4">
            <button onclick="comboHandsUndo()" class="btn-3d bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-sm px-4 py-2 rounded-xl ${h.history.length === 0 ? 'opacity-40 pointer-events-none' : ''}">↩️ Ta tillbaka</button>
            <button onclick="checkComboHandsDist()" class="btn-3d bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-display font-bold text-lg px-6 py-2 rounded-xl">Klart delat! ➔</button>
        </div>` : `
        <div class="flex justify-center gap-3 mt-4">
            <button onclick="checkComboHandsTake()" class="btn-3d bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-display font-bold text-lg px-6 py-2 rounded-xl">Ta dessa högar! ✓</button>
        </div>`;

    document.getElementById('combo-visual-container').innerHTML = `
        <div class="w-full max-w-xl">${trayHtml}
            <div class="flex flex-wrap justify-center gap-3">${pilesHtml}</div>
            ${footer}
        </div>`;
}

export function comboHandsClick(i) {
    const cur = state.currentCombo;
    const h = cur && cur.hands;
    if (!h) return;
    playSound('click');
    if (h.phase === 'dist') {
        const left = cur.total - h.piles.reduce((s, n) => s + n, 0);
        if (left <= 0) return;
        h.piles[i]++;
        h.history.push(i);
    } else {
        if (h.taken.has(i)) h.taken.delete(i);
        else if (h.taken.size < cur.num) h.taken.add(i);
    }
    renderComboHands();
}

export function comboHandsUndo() {
    const cur = state.currentCombo;
    const h = cur && cur.hands;
    if (!h || h.phase !== 'dist' || h.history.length === 0) return;
    playSound('click');
    h.piles[h.history.pop()]--;
    renderComboHands();
}

export function checkComboHandsDist() {
    const cur = state.currentCombo;
    const h = cur && cur.hands;
    if (!h || h.phase !== 'dist') return;
    const left = cur.total - h.piles.reduce((s, n) => s + n, 0);
    if (left > 0) {
        showFeedback('combo-feedback', false, `🧺 Det finns fortfarande ${left} kvar i brickan – dela ut alla!`);
        return;
    }
    const min = Math.min(...h.piles), max = Math.max(...h.piles);
    if (min !== max) {
        showFeedback('combo-feedback', false, `🤔 Nästan! Högarna har inte lika många – en har ${max}, en annan ${min}. Justera med "↩️ Ta tillbaka"!`);
        return;
    }
    h.phase = 'take';
    playSound('correct');
    showFeedback('combo-feedback', true, `👏 Bra delat! Varje hög fick ${cur.perPile} – nu tar du ${cur.num} ${cur.num === 1 ? 'hög' : 'högar'}!`);
    renderComboHands();
}

export function checkComboHandsTake() {
    const cur = state.currentCombo;
    const h = cur && cur.hands;
    if (!h || h.phase !== 'take') return;
    if (h.taken.size !== cur.num) {
        showFeedback('combo-feedback', false, `🤔 Du ska ta ${formatFractionHTML(cur.num, cur.den)} – det är ${cur.num} av ${cur.den} högar. Du har valt ${h.taken.size}!`);
        return;
    }
    const items = [...h.taken].reduce((s, i) => s + h.piles[i], 0);
    addReward(2);
    showFeedback('combo-feedback', true, `🎉 ${formatFractionHTML(cur.num, cur.den)} av ${cur.total} = ${items} ${cur.item ? cur.item.emoji : '🍎'} – du delade upp och tog rätt högar själv!`);
    document.getElementById('combo-next-wrap').classList.remove('hidden');
}

// "Visa mig": bråk av ett antal = dela i lika högar, ta täljarens högar.
export function buildComboDemoSteps() {
    const piles = (den, taken, per) => `<div class="flex flex-wrap justify-center gap-3 my-2">` +
        Array.from({ length: den }, (_, p) => `
            <div class="px-3 py-2 rounded-2xl border-2 ${p < taken ? 'bg-indigo-100 border-indigo-400' : 'bg-slate-50 border-slate-200 opacity-75'}">
                <div class="text-base sm:text-lg font-display font-bold text-slate-900">${'🍎'.repeat(per)}</div>
                <div class="text-[11px] font-extrabold ${p < taken ? 'text-indigo-900' : 'text-slate-500'}">Hög ${p + 1} (${per} st)</div>
            </div>`).join('') + `</div>`;
    const deal = (den, per) => `<div class="my-2">
        <div class="flex justify-center gap-0.5 mb-3 text-2xl">${Array.from({ length: den * per }, (_, i) => `<span data-aapple="${i}">🍎</span>`).join('')}</div>
        <div class="flex flex-wrap justify-center gap-3">${Array.from({ length: den }, (_, p) => `
            <div class="px-3 py-2 rounded-2xl border-2 bg-slate-50 border-slate-200">
                <div class="flex gap-1">${Array.from({ length: per }, (_, k) => `<span class="apple-slot" data-aslot="${p}-${k}"></span>`).join('')}</div>
                <div class="text-[11px] font-extrabold text-slate-500 text-center">Hög ${p + 1}</div>
            </div>`).join('')}</div>
    </div>`;
    const dealFly = (den, per) => {
        const fly = [];
        let i = 0;
        for (let round = 0; round < per; round++) {
            for (let p = 0; p < den; p++, i++) {
                fly.push({ text: '🍎', from: `[data-aapple="${i}"]`, to: `[data-aslot="${p}-${round}"]`, cls: 'fly-emoji', hideSource: true, hideTarget: false, delay: 500 + i * 170 });
            }
        }
        return fly;
    };
    return { steps: [
        { text: `<p>Hur mycket är <strong>⅓ av 12 äpplen</strong>? "Av" betyder: dela alla <strong>12</strong> äpplen i <strong>3 lika stora högar</strong> (nämnaren!).</p>`,
          html: `<div class="text-4xl my-3">🍎🍎🍎🍎🍎🍎🍎🍎🍎🍎🍎🍎</div>` },
        { text: `<p>Dela upp: <strong>${divStackHTML(12, 3)} = 4 äpplen</strong> i varje hög. Varvet går runt – en till varje hög i taget!</p>`,
          html: deal(3, 4),
          anim: { fly: dealFly(3, 4) } },
        { text: `<p>Nu säger <strong>täljaren</strong> hur många högar vi tar: ⅓ betyder <strong>1 hög</strong> ➔ <strong>4 äpplen</strong>!</p>`,
          html: piles(3, 1, 4) },
        { text: `<p>Vid <strong>2/3</strong> tar du <strong>två</strong> högar: 2 × 4 = <strong>8 äpplen</strong>. Antalet högar du delar upp är alltid nämnaren – antalet du <em>tar</em> är täljaren!</p>`,
          warn: true,
          html: piles(3, 2, 4) },
        { text: `<p><strong>Din tur!</strong> Hur mycket är <strong>2/3 av 12</strong>?</p>`,
          html: piles(3, 0, 4),
          guess: { options: [
              { label: '4 äpplen', ok: false },
              { label: '8 äpplen', ok: true },
              { label: '6 äpplen', ok: false },
          ] },
          doneText: `${divStackHTML(12, 3)} = 4 per hög, 2 högar ➔ <strong>8 äpplen</strong>! 🎉` },
        { text: `<p>Men ibland är frågan <strong>baklänges</strong>! "8 äpplen är ¼ av alla i lådan – hur många finns det <strong>totalt</strong>?" Nu känner vi bara <strong>en</strong> hög…</p>`,
          html: `<div class="flex flex-wrap justify-center gap-3 my-2">
              <div class="px-3 py-2 rounded-2xl border-2 bg-indigo-100 border-indigo-400">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-900">🍎🍎🍎🍎🍎🍎🍎🍎</div>
                  <div class="text-[11px] font-extrabold text-indigo-900">Hög 1 – 8 st, denna vet vi!</div>
              </div>
              ${[2, 3, 4].map(p => `
              <div class="px-3 py-2 rounded-2xl border-2 border-dashed bg-slate-50 border-slate-300">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-300">❓</div>
                  <div class="text-[11px] font-extrabold text-slate-400">Hög ${p} – okänd!</div>
              </div>`).join('')}
          </div>` },
        { text: `<p>Nyckeln: <strong>alla högar är lika stora!</strong> Den öppna högen avslöjar storleken – titta när de mystiska högarna avslöjas:</p>`,
          html: `<div class="flex flex-wrap justify-center gap-3 my-2">
              <div class="px-3 py-2 rounded-2xl border-2 bg-indigo-100 border-indigo-400">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-900">8 st</div>
                  <div class="text-[11px] font-extrabold text-indigo-900">Hög 1</div>
              </div>
              ${[2, 3, 4].map((p, i) => `
              <div class="relative px-3 py-2 rounded-2xl border-2 border-dashed bg-slate-50 border-slate-300 overflow-hidden">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-300">❓</div>
                  <div class="text-[11px] font-extrabold text-slate-400">Hög ${p}</div>
                  <div class="demo-pop absolute inset-0 bg-indigo-100 flex flex-col items-center justify-center rounded-2xl" style="animation-delay:${0.6 + i * 0.6}s">
                      <div class="text-base sm:text-lg font-display font-bold text-slate-900">8 st!</div>
                      <div class="text-[11px] font-extrabold text-indigo-900">Hög ${p}</div>
                  </div>
              </div>`).join('')}
          </div>
          <div class="demo-pop font-display font-extrabold text-xl sm:text-2xl text-indigo-800 mt-2" style="animation-delay:2.6s">4 högar × 8 = <strong>32 äpplen totalt</strong>!</div>` },
        { text: `<p><strong>Din tur – baklänges!</strong> 6 bollar är ⅓ av alla bollar i säcken. Hur många bollar finns det totalt?</p>`,
          html: `<div class="flex flex-wrap justify-center gap-3 my-2">
              <div class="px-3 py-2 rounded-2xl border-2 bg-indigo-100 border-indigo-400">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-900">⚽⚽⚽⚽⚽⚽</div>
                  <div class="text-[11px] font-extrabold text-indigo-900">Hög 1 – 6 st</div>
              </div>
              ${[2, 3].map(p => `
              <div class="px-3 py-2 rounded-2xl border-2 border-dashed bg-slate-50 border-slate-300">
                  <div class="text-base sm:text-lg font-display font-bold text-slate-300">❓</div>
                  <div class="text-[11px] font-extrabold text-slate-400">Hög ${p}</div>
              </div>`).join('')}
          </div>`,
          guess: { options: [
              { label: '9 bollar', ok: false },
              { label: '18 bollar', ok: true },
              { label: '6 bollar', ok: false },
          ] },
          doneText: `18 bollar! En hög är 6 st och det finns 3 högar: 3 × 6 = 18. (9 var plus-fällan — man lägger inte till nämnaren!) 🎉` },
    ] };
}
