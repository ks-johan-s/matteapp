// js/modules/frac.js — autogenererad av split.py från original.html
import { addReward, playSound, resetStreak, state } from '../core.js';
import { setHintSteps } from '../hints.js';
import { formatFractionHTML, formatMixedHTML, randInt, showFeedback, shuffleArray } from '../utils.js';
import { renderTaskProgress, taskPartCorrect, taskNext, hideTaskProgress } from '../taskflow.js';
import { renderPizzaSVG, divStackHTML, ROUND_TREATS } from '../visuals.js';

export function setFracSubMode(mode) {
    playSound('click');
    state.fracSubMode = mode;
    ['mix', 'frac', 'mixed', 'twins', 'percent', 'percentof', 'change', 'arith'].forEach(m => {
        const btn = document.getElementById(`frac-sub-${m}`);
        if (!btn) return;
        btn.className = 'px-3 py-1 rounded-xl text-xs sm:text-sm font-extrabold ' +
            (m === mode ? 'bg-pink-600 text-white' : 'bg-white border border-pink-200 text-slate-700');
    });
    generateFracQuestion();
}

export function generateFracQuestion() {
    state.fracTask = null;
    hideTaskProgress('frac');
    document.getElementById('frac-feedback').classList.add('hidden');
    document.getElementById('frac-next-wrap').classList.add('hidden');
    document.getElementById('frac-twins-btn-wrap').classList.add('hidden');
    document.getElementById('frac-type-whole-wrap').classList.add('hidden');
    document.getElementById('frac-type-stack-wrap').classList.remove('hidden');
    document.getElementById('frac-type-pct-wrap').classList.add('hidden');

    let mode = state.fracSubMode;
    if (mode === 'mix') mode = ['frac', 'mixed', 'twins', 'percent', 'percentof', 'change', 'arith'][randInt(0, 6)];

    const toggleWrap = document.getElementById('frac-input-mode-toggle');
    const optsEl = document.getElementById('frac-options');
    const typeEl = document.getElementById('frac-type-wrap');
    const visEl = document.getElementById('frac-visual-container');

    if (mode === 'twins') {
        if (toggleWrap) toggleWrap.classList.add('hidden');
        optsEl.classList.add('hidden');
        typeEl.classList.add('hidden');
        document.getElementById('frac-twins-btn-wrap').classList.remove('hidden');

        const twinPairs = state.difficulty === 'hard'
            ? [
                { n1: 2, d1: 5, d2: 10, targetCount: 4 },
                { n1: 3, d1: 5, d2: 10, targetCount: 6 },
                { n1: 4, d1: 5, d2: 10, targetCount: 8 },
                { n1: 2, d1: 3, d2: 12, targetCount: 8 },
                { n1: 3, d1: 4, d2: 12, targetCount: 9 },
                { n1: 5, d1: 6, d2: 12, targetCount: 10 }
              ]
            : [
                { n1: 1, d1: 2, d2: 4, targetCount: 2 },
                { n1: 1, d1: 2, d2: 6, targetCount: 3 },
                { n1: 1, d1: 3, d2: 6, targetCount: 2 },
                { n1: 2, d1: 3, d2: 6, targetCount: 4 },
                { n1: 1, d1: 4, d2: 8, targetCount: 2 },
                { n1: 3, d1: 4, d2: 8, targetCount: 6 }
              ];
        const pair = twinPairs[randInt(0, twinPairs.length - 1)];
        state.twinSelected = [];
        state.currentFrac = { type: 'twins', ...pair };

        document.getElementById('frac-mode-badge').textContent = '👯 Bråktvillingar';
        document.getElementById('frac-question-text').innerHTML = `Färglägg den högra pizzan så den blir lika stor som ${formatFractionHTML(pair.n1, pair.d1)} !`;

        const renderTwinBox = () => {
            visEl.innerHTML = `
                <div class="flex flex-col items-center bg-pink-50/70 p-4 rounded-3xl border-2 border-pink-200">
                    <span class="text-xs font-extrabold text-pink-900 mb-1">Målpizza: ${formatFractionHTML(pair.n1, pair.d1)}</span>
                    ${renderPizzaSVG(pair.d1, Array.from({ length: pair.n1 }, (_, i) => i), false, '', 145)}
                </div>
                <span class="font-display font-bold text-3xl text-slate-400">=</span>
                <div class="flex flex-col items-center bg-emerald-50/70 p-4 rounded-3xl border-2 border-emerald-300">
                    <span class="text-xs font-extrabold text-emerald-900 mb-1">Klicka på bitarna: ${formatFractionHTML(state.twinSelected.length, pair.d2)}</span>
                    ${renderPizzaSVG(pair.d2, state.twinSelected, true, 'toggleTwinSlice', 145)}
                </div>
            `;
        };
        state.renderTwinBox = renderTwinBox;
        renderTwinBox();

        setHintSteps('frac', [
            `<p>Den vänstra pizzan visar ${formatFractionHTML(pair.n1, pair.d1)}. Den högra är delad i <strong>${pair.d2} bitar</strong> (${pair.d2 / pair.d1} gånger fler bitar).</p>`,
            `<p>Då behöver du färglägga <strong>${pair.n1} × ${pair.d2 / pair.d1} = ${pair.targetCount} bitar</strong> i den högra pizzan!</p>`
        ]);
        return;
    }

    if (toggleWrap) toggleWrap.classList.remove('hidden');

    if (mode === 'frac') {
        const dens = state.difficulty === 'easy'
            ? [2, 3, 4]
            : (state.difficulty === 'medium' ? [3, 4, 5, 6, 8] : [5, 6, 8, 9, 10, 12]);
        const den = dens[randInt(0, dens.length - 1)];
        const num = randInt(state.difficulty === 'hard' ? 2 : 1, den - 1);
        const treatKeys = Object.keys(ROUND_TREATS);
        const treat = treatKeys[randInt(0, treatKeys.length - 1)];
        const treatName = ROUND_TREATS[treat].name;

        // Uppgiften: SAMMA bakelse hela vägen — först avläsning, sen
        // komplementet (delarna summerar till en hel!), sist en
        // hypotetisk fördjupning.
        const pizza = renderPizzaSVG(den, Array.from({ length: num }, (_, i) => i), false, '', 165, null, treat);
        const miniFrac = (label, fracCls, ansN, ansD) => `<div class="my-1.5 flex items-center justify-center gap-3">
            ${renderPizzaSVG(den, label === 'den' ? Array.from({ length: den }, (_, i) => i) : Array.from({ length: num }, (_, i) => i), false, '', 90)}
            <div class="text-left">
                <div class="stacked-frac"><span class="stacked-frac-num ${fracCls === 'num' ? 'text-rose-600' : 'text-slate-400'}">${ansN}</span><span class="stacked-frac-den ${fracCls === 'den' ? 'text-sky-700' : 'text-slate-400'}">${ansD}</span></div>
                <div class="text-[10px] font-extrabold text-slate-500 mt-1">${label === 'den' ? `nämnaren = ${ansD} bitar totalt` : `täljaren = ${ansN} bitar`}</div>
            </div>
        </div>`;

        const parts = [
            {
                qText: `Hur stor del av ${treatName} är färgad?`,
                answer: { n: num, d: den },
                hints: [
                    `<p>Räkna hur många bitar pizzan är delad i totalt: <strong>${den} bitar</strong> (det är <strong class="text-sky-700">nämnaren</strong> där nere).</p>` + miniFrac('den', 'den', num, den),
                    `<p>Räkna hur många bitar som är färgade: <strong>${num} bitar</strong> (det är <strong class="text-rose-600">täljaren</strong> där uppe) ➔ ${formatFractionHTML(num, den)}!</p>` + miniFrac('num', 'num', num, den)
                ],
            },
            {
                qText: `Hur stor del av ${treatName} är INTE färgad?`,
                answer: { n: den - num, d: den },
                hints: [
                    `<p>Samma pizza — men nu räknar vi de <strong>ofärgade</strong> bitarna istället! Nämnaren är densamma: <strong>${den} bitar</strong> totalt.</p>`,
                    `<p>Räkna de ofärgade bitarna: <strong>${den} − ${num} = ${den - num} bitar</strong> ➔ ${formatFractionHTML(den - num, den)}. Notera: den färgade delen + den ofärgade delen = en hel pizza!</p>` + miniFrac('num', 'num', den - num, den)
                ],
            },
        ];
        if (state.difficulty !== 'easy') {
            const more = num + 1;
            const isWhole = more === den;
            parts.push({
                qText: isWhole
                    ? `Tänk att den sista ofärgade biten färgläggs — hur stor del är färgad då?`
                    : `Tänk att EN bit till färgläggs — hur stor del av ${treatName} är färgad då?`,
                answer: { n: more, d: den },
                hints: [
                    `<p>Pizzan ändras inte riktigt — men <strong>tänk</strong> att en ofärgad bit till blir färgad. Nämnaren är fortfarande <strong>${den}</strong>.</p>`,
                    isWhole
                        ? `<p>${num} färgade + 1 till = <strong>${den} av ${den}</strong> — HELA pizzan! När täljaren och nämnaren är lika är det en hel ➔ ${formatFractionHTML(den, den)}!</p>`
                        : `<p>${num} färgade + 1 till = <strong>${more} färgade bitar</strong> ➔ ${formatFractionHTML(more, den)}!</p>` + miniFrac('num', 'num', more, den)
                ],
            });
        }

        state.fracTask = { parts, partIdx: 0, kind: 'frac-read', num, den, treat, pizza };
        mountFracPart();
        return;
    } else if (mode === 'mixed') {
        const whole = randInt(state.difficulty === 'hard' ? 2 : 1, state.difficulty === 'easy' ? 2 : 4);
        const den = state.difficulty === 'hard'
            ? [4, 5, 6, 8][randInt(0, 3)]
            : [2, 3, 4][randInt(0, 2)];
        const num = randInt(state.difficulty === 'hard' ? 2 : 1, den - 1);
        state.currentFrac = { type: 'mixed', whole, num, den };

        document.getElementById('frac-mode-badge').textContent = '🍕🍕 Blandad form';
        document.getElementById('frac-question-text').textContent = 'Skriv hur många hela och hur många delar som visas!';
        let pizzasHtml = '';
        for (let w = 0; w < whole; w++) {
            pizzasHtml += renderPizzaSVG(den, Array.from({ length: den }, (_, i) => i), false, '', 120);
        }
        pizzasHtml += renderPizzaSVG(den, Array.from({ length: num }, (_, i) => i), false, '', 120);
        visEl.innerHTML = pizzasHtml;

        setHintSteps('frac', [
            `<p>Räkna först de <strong>hela</strong> pizzorna som är helt färgade: <strong>${whole} hela</strong>.</p>`,
            `<p>Titta på den sista pizzan: <strong>${num} av ${den}</strong> bitar är färgade (${formatFractionHTML(num, den)}). Tillsammans blir det ${formatMixedHTML(whole, num, den)}!</p>`
        ]);

        if (state.inputModes.frac === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            const choices = [{ w: whole, n: num, d: den }];
            while (choices.length < 4) {
                const cw = randInt(1, 3);
                const cd = [2, 3, 4][randInt(0, 2)];
                const cn = randInt(1, cd - 1);
                if (!choices.some(c => c.w === cw && c.n === cn && c.d === cd)) choices.push({ w: cw, n: cn, d: cd });
            }
            const shuffled = shuffleArray(choices);
            state.currentFrac.choices = shuffled;
            optsEl.innerHTML = shuffled.map((c, idx) => `
                <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-3.5 font-display font-bold text-2xl text-slate-900">
                    ${formatMixedHTML(c.w, c.n, c.d)}
                </button>
            `).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            document.getElementById('frac-type-whole-wrap').classList.remove('hidden');
            document.getElementById('frac-type-whole-wrap').classList.add('flex');
            document.getElementById('frac-input-whole').value = '';
            document.getElementById('frac-input-num').value = '';
            document.getElementById('frac-input-den').value = '';
            document.getElementById('frac-input-whole').focus();
        }
    } else if (mode === 'percentof') {
        const recipes = state.difficulty === 'easy'
            ? [{ n: 1, d: 2 }, { n: 1, d: 4 }, { n: 1, d: 5 }]
            : (state.difficulty === 'medium'
                ? [{ n: 1, d: 4 }, { n: 3, d: 4 }, { n: 1, d: 5 }, { n: 2, d: 5 }, { n: 1, d: 10 }]
                : [{ n: 3, d: 4 }, { n: 2, d: 5 }, { n: 3, d: 5 }, { n: 4, d: 5 }, { n: 3, d: 10 }, { n: 7, d: 10 }, { n: 9, d: 10 }, { n: 3, d: 20 }, { n: 7, d: 20 }]);
        const r = recipes[randInt(0, recipes.length - 1)];
        const perPart = randInt(state.difficulty === 'easy' ? 2 : 3, state.difficulty === 'hard' ? 15 : 10);
        const amount = r.d * perPart;
        const answer = r.n * perPart;
        const pct = Math.round((r.n / r.d) * 100);
        const things = [
            { text: 'kr i veckopengen', unit: 'kr' },
            { text: 'äpplen i korgen', unit: 'äpplen' },
            { text: 'sidor i boken', unit: 'sidor' },
            { text: 'minuter av en lektion', unit: 'minuter' },
            { text: 'elever i klassen', unit: 'elever' }
        ];
        const thing = things[randInt(0, things.length - 1)];
        state.currentFrac = { type: 'percentof', n: r.n, d: r.d, pct, amount, perPart, answer, unit: thing.unit };

        document.getElementById('frac-mode-badge').textContent = '💰 Procent av ett antal';
        document.getElementById('frac-question-text').innerHTML = `Hur mycket är <strong>${pct} %</strong> av <strong>${amount} ${thing.text}</strong>?`;

        visEl.innerHTML = `
            <div class="w-full max-w-xl">
                <div class="flex gap-1.5 justify-center">
                    ${Array.from({ length: r.d }, (_, i) => `
                        <div class="pile-pop flex-1 rounded-xl border-2 py-2 px-1 ${i < r.n ? 'bg-pink-200 border-pink-400' : 'bg-slate-100 border-slate-300'}" style="animation-delay:${i * 110}ms">
                            <div class="font-display font-bold text-lg ${i < r.n ? 'text-pink-950' : 'text-slate-500'}">${perPart}</div>
                            <div class="text-[10px] font-extrabold ${i < r.n ? 'text-pink-900' : 'text-slate-400'}">${i < r.n ? '💰' : 'del ' + (i + 1)}</div>
                        </div>`).join('')}
                </div>
                <div class="text-xs font-extrabold text-pink-900 mt-2">${pct} % = ${formatFractionHTML(r.n, r.d)} – ${r.n} av ${r.d} delar är markerade</div>
            </div>`;

        setHintSteps('frac', [
            `<p><strong>${pct} %</strong> betyder ${formatFractionHTML(r.n, r.d)} – dela <strong>${amount}</strong> i <strong>${r.d} lika delar</strong>.</p>`,
            `<p>Varje del är ${divStackHTML(amount, r.d)} = <strong>${perPart}</strong>. Vi ska ha <strong>${r.n}</strong> ${r.n === 1 ? 'del' : 'delar'}: ${r.n} × ${perPart} = <strong>${answer}</strong>!</p>`
        ]);

        if (state.inputModes.frac === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            const set = new Set([answer]);
            while (set.size < 4) {
                const cand = answer + [-perPart, perPart, -2, 2, -1, 1][randInt(0, 5)];
                if (cand > 0 && cand <= amount) set.add(cand);
            }
            const shuffled = shuffleArray([...set]);
            state.currentFrac.choices = shuffled;
            optsEl.innerHTML = shuffled.map((v, idx) => `
                <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                    ${v} ${thing.unit}
                </button>
            `).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            document.getElementById('frac-type-stack-wrap').classList.add('hidden');
            document.getElementById('frac-type-pct-wrap').classList.remove('hidden');
            document.getElementById('frac-type-pct-wrap').classList.add('flex');
            document.getElementById('frac-type-pct-unit').textContent = thing.unit;
            const inp = document.getElementById('frac-input-pct');
            inp.value = '';
            inp.focus();
        }
    } else if (mode === 'arith') {
        let n1, d1, n2, d2;
        const sameDen = state.difficulty !== 'hard' || Math.random() < 0.4;
        if (sameDen) {
            d1 = state.difficulty === 'easy' ? [3, 4, 5, 6][randInt(0, 3)] : [4, 5, 6, 8][randInt(0, 3)];
            d2 = d1;
            n1 = randInt(1, d1 - 1);
            n2 = randInt(1, d1 - 1);
            if (state.difficulty === 'easy' && n1 + n2 > d1) n2 = d1 - n1;
        } else {
            d1 = [2, 3, 4, 5][randInt(0, 3)];
            d2 = d1 * randInt(2, 3);
            n1 = randInt(1, d1 - 1);
            n2 = randInt(1, d2 - 1);
        }
        const cd = d2;
        const aNum = n1 * (cd / d1);
        const bNum = n2 * (cd / d2);
        const op = Math.random() < 0.45 && aNum > bNum ? '−' : '+';
        const resNum = op === '+' ? aNum + bNum : aNum - bNum;
        const gcd = (a, b) => (b ? gcd(b, a % b) : a);
        const gg = gcd(resNum, cd);
        const ansNum = resNum / gg, ansDen = cd / gg;
        state.currentFrac = { type: 'arith', n1, d1, n2, d2, op, resNum, cd, ansNum, ansDen };

        document.getElementById('frac-mode-badge').textContent = '➕ Räkna med bråk';
        document.getElementById('frac-question-text').innerHTML = `Beräkna: <span class="inline-flex items-center gap-2">${formatFractionHTML(n1, d1)}<span class="text-pink-600 font-bold">${op}</span>${formatFractionHTML(n2, d2)}</span>`;
        visEl.innerHTML = `
            ${renderPizzaSVG(d1, Array.from({ length: n1 }, (_, i) => i), false, '', 115)}
            <span class="font-display font-bold text-4xl text-pink-600">${op}</span>
            ${renderPizzaSVG(d2, Array.from({ length: n2 }, (_, i) => i), false, '', 115)}
            <span class="font-display font-bold text-4xl text-slate-400">=</span>
            <span class="font-display font-bold text-4xl text-pink-700">?</span>`;

        const simplifyNote = gg > 1 ? ` (förkorta till ${formatFractionHTML(ansNum, ansDen)})` : '';
        setHintSteps('frac', sameDen
            ? [`<p>Båda bråken har <strong>samma nämnare ${d1}</strong> – räkna bara på täljarna: ${n1} ${op} ${n2} = <strong>${resNum}</strong>.</p>`,
               `<p>Svaret är ${formatFractionHTML(resNum, cd)}${simplifyNote}!</p>`]
            : [`<p>Olika nämnare! <strong>Förläng</strong> ${formatFractionHTML(n1, d1)} med ${cd / d1} ➔ ${formatFractionHTML(aNum, cd)} så att båda får ${cd}delar.</p>`,
               `<p>Nu kan vi räkna på täljarna: ${aNum} ${op} ${bNum} = <strong>${resNum}</strong> ➔ ${formatFractionHTML(resNum, cd)}${simplifyNote}!</p>`]);

        if (state.inputModes.frac === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            const choices = [{ n: ansNum, d: ansDen }];
            const wrongs = [{ n: resNum === ansNum ? resNum + 1 : resNum, d: cd === ansDen ? cd + 1 : cd },
                            { n: ansNum + 1, d: ansDen },
                            { n: Math.max(1, ansNum - 1), d: ansDen }];
            for (const w of wrongs) {
                if (choices.length < 4 && !choices.some(c => c.n === w.n && c.d === w.d)) choices.push(w);
            }
            const shuffled = shuffleArray(choices);
            state.currentFrac.choices = shuffled;
            optsEl.innerHTML = shuffled.map((c, idx) => `
                <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-3.5 font-display font-bold text-2xl text-slate-900">
                    ${formatFractionHTML(c.n, c.d)}
                </button>
            `).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            document.getElementById('frac-input-num').value = '';
            document.getElementById('frac-input-den').value = '';
            document.getElementById('frac-input-num').focus();
        }
    } else if (mode === 'change') {
        const isInc = Math.random() < 0.5;
        const pctPool = state.difficulty === 'easy' ? [10, 50]
            : state.difficulty === 'medium' ? [10, 20, 25, 50]
            : [5, 10, 15, 20, 25, 30, 75];
        const pct = pctPool[randInt(0, pctPool.length - 1)];
        const fmtKr = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

        const incScenarios = [
            { big: true, unit: 'kr', txt: (A, p) => `Per tjänar <strong>${fmtKr(A)} kr</strong> i månaden. Han får <strong>${p} %</strong> löneökning.`, q: 'Vad blir hans nya lön?' },
            { big: true, unit: 'kr', txt: (A, p) => `Elin tjänar <strong>${fmtKr(A)} kr</strong> i månaden. Hon får <strong>${p} %</strong> löneökning.`, q: 'Vad blir hennes nya lön?' },
            { big: false, unit: 'kr', txt: (A, p) => `Priset på en cykel som kostade <strong>${fmtKr(A)} kr</strong> höjs med <strong>${p} %</strong>.`, q: 'Vad kostar cykeln nu?' },
            { big: false, unit: 'medlemmar', txt: (A, p) => `I idrottsklubben finns <strong>${A} medlemmar</strong>. Antalet ökar med <strong>${p} %</strong>.`, q: 'Hur många medlemmar finns det i klubben nu?' }
        ];
        const decScenarios = [
            { big: false, unit: 'kr', txt: (A, p) => `En tröja kostar <strong>${fmtKr(A)} kr</strong>. Den säljs med <strong>${p} %</strong> rabatt.`, q: 'Vad kostar tröjan nu?' },
            { big: false, unit: 'kr', txt: (A, p) => `Ett tv-spel kostar <strong>${fmtKr(A)} kr</strong>. På rean är det <strong>${p} %</strong> rabatt.`, q: 'Vad kostar spelet nu?' },
            { big: false, unit: 'kr', txt: (A, p) => `En biljett till konserten kostar <strong>${fmtKr(A)} kr</strong>. Priset sänks med <strong>${p} %</strong>.`, q: 'Vad kostar biljetten nu?' },
            { big: false, unit: 'kr', txt: (A, p) => `En ryggsäck kostar <strong>${fmtKr(A)} kr</strong>. Den säljs med <strong>${p} %</strong> rabatt.`, q: 'Vad kostar ryggsäcken nu?' }
        ];
        const scen = (isInc ? incScenarios : decScenarios)[randInt(0, (isInc ? incScenarios : decScenarios).length - 1)];
        // Belopp i hela hundratal (eller tusental för löner) så procentdelen alltid blir heltal
        const amount = scen.big ? randInt(10, 30) * 1000 : randInt(2, 9) * 100;
        const part = Math.round(amount * pct / 100);
        const answer = isInc ? amount + part : amount - part;

        document.getElementById('frac-mode-badge').textContent = isInc ? '📈 Procentuell ökning' : '📉 Procentuell minskning';
        document.getElementById('frac-question-text').innerHTML = `${scen.txt(amount, pct)}<br><span class="text-pink-800">${scen.q}</span>`;

        // Stapelvisual: ökning = grön bit växer på, minskning = röd bit försvinner
        visEl.innerHTML = `
            <div class="w-full max-w-xl mx-auto">
                ${isInc ? `
                <div class="flex h-16 rounded-2xl overflow-hidden border-2 border-emerald-300 shadow-sm text-center">
                    <div class="bg-amber-300 flex items-center justify-center font-extrabold text-amber-950 text-sm sm:text-base" style="width:${100 * 100 / (100 + pct)}%">${fmtKr(amount)}</div>
                    <div class="pile-pop bg-emerald-400 flex items-center justify-center font-extrabold text-emerald-950 text-sm sm:text-base" style="width:${100 * pct / (100 + pct)}%;animation-delay:.4s">+${pct} %</div>
                </div>
                <div class="text-xs font-extrabold text-emerald-900 mt-1.5">Nya värdet = hela baren (ursprunget + den gröna biten)</div>` : `
                <div class="flex h-16 rounded-2xl overflow-hidden border-2 border-rose-300 shadow-sm text-center">
                    <div class="bg-amber-300 flex items-center justify-center font-extrabold text-amber-950 text-sm sm:text-base" style="width:${100 - pct}%">kvar?</div>
                    <div class="pile-pop bg-rose-400 flex items-center justify-center font-extrabold text-rose-950 text-sm sm:text-base" style="width:${pct}%;animation-delay:.4s">−${pct} %</div>
                </div>
                <div class="text-xs font-extrabold text-rose-900 mt-1.5">Hela baren är ${fmtKr(amount)} — den röda biten försvinner</div>`}
            </div>`;

        const pctTricks = {
            5: `5 % är hälften av 10 % — dela med 10 och halvera`,
            10: `10 % = en tiondel — dela med 10`,
            15: `15 % = 10 % + 5 %`,
            20: `20 % = en femtedel — dela med 5`,
            25: `25 % = en fjärdedel — dela med 4`,
            30: `30 % = tre tiondelar — räkna ut 10 % och multiplicera med 3`,
            50: `50 % = hälften`,
            75: `75 % = tre fjärdedelar — dela med 4 och multiplicera med 3`
        };
        setHintSteps('frac', [
            `<p><strong>Steg 1:</strong> räkna ut ${pct} % av ${fmtKr(amount)}. Knepet: <strong>${pctTricks[pct]}</strong>!</p>
             <p class="mt-1">${fmtKr(amount)} → ${pct} % är <strong>${fmtKr(part)}</strong> ${scen.unit}.</p>`,
            `<p><strong>Steg 2:</strong> frågan är det <strong>nya</strong> värdet! ${isInc ? 'Lägg till' : 'Dra ifrån'}: ${fmtKr(amount)} ${isInc ? '+' : '−'} ${fmtKr(part)} = <strong>${fmtKr(answer)}</strong> ${scen.unit}!</p>
             <p class="mt-1 text-pink-900">Vanligaste felet: att svara med bara ${isInc ? 'höjningen' : 'rabatten'} (${fmtKr(part)}) — men det är ju bara förändringen!</p>`
        ]);

        const trapFeedback = {};
        const wrongDir = isInc ? amount - part : amount + part;
        trapFeedback[part] = `🪤 Det där är bara ${isInc ? 'höjningen' : 'rabatten'} — inte det nya värdet! Du måste ${isInc ? 'lägga den till' : 'dra den ifrån'} ${fmtKr(amount)}: ${fmtKr(amount)} ${isInc ? '+' : '−'} ${fmtKr(part)} = ?`;
        trapFeedback[wrongDir] = `🪤 Fel håll! Värdet <strong>${isInc ? 'ökar' : 'minskar'}</strong> — du ska ${isInc ? 'lägga till' : 'dra ifrån'}, inte tvärtom.`;

        state.currentFrac = { type: 'change', pct, amount, part, answer, unit: scen.unit, isInc, trapFeedback, fmtKr: true };

        if (state.inputModes.frac === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            // part och fel-riktning är de pedagogiskt viktigaste fällorna — de prioriteras.
            // (Vid 50 % rabatt sammanfaller part med svaret och fällan är matematiskt omöjlig,
            //  då fyller vi upp med närliggande värden istället.)
            const primary = [];
            for (const t of [part, wrongDir, answer + part, answer * 2, amount]) {
                if (t > 0 && t !== answer && !primary.includes(t)) primary.push(t);
            }
            const halfStep = Math.max(10, Math.round(part / 2));
            for (const f of [answer + halfStep, answer - halfStep, answer + 100, answer + amount]) {
                if (primary.length >= 4) break;
                if (f > 0 && f !== answer && !primary.includes(f)) primary.push(f);
            }
            const trapArr = primary.slice(0, 3);
            const shuffled = shuffleArray([answer, ...trapArr]);
            state.currentFrac.choices = shuffled;
            optsEl.innerHTML = shuffled.map((v, idx) => `
                <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-4 px-1 font-display font-bold text-xl sm:text-2xl text-slate-900">
                    ${fmtKr(v)}
                </button>
            `).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            document.getElementById('frac-type-stack-wrap').classList.add('hidden');
            document.getElementById('frac-type-pct-wrap').classList.remove('hidden');
            document.getElementById('frac-type-pct-wrap').classList.add('flex');
            document.getElementById('frac-type-pct-unit').textContent = scen.unit;
            const inp = document.getElementById('frac-input-pct');
            inp.value = '';
            inp.focus();
        }
    } else {
        const pctItems = state.difficulty === 'hard'
            ? [
                { n: 3, d: 5, pct: 60 },
                { n: 4, d: 5, pct: 80 },
                { n: 3, d: 10, pct: 30 },
                { n: 7, d: 10, pct: 70 },
                { n: 9, d: 10, pct: 90 },
                { n: 1, d: 20, pct: 5 },
                { n: 3, d: 20, pct: 15 },
                { n: 7, d: 20, pct: 35 }
              ]
            : [
                { n: 1, d: 2, pct: 50 },
                { n: 1, d: 4, pct: 25 },
                { n: 3, d: 4, pct: 75 },
                { n: 4, d: 4, pct: 100 },
                { n: 1, d: 5, pct: 20 },
                { n: 2, d: 5, pct: 40 },
                { n: 1, d: 10, pct: 10 }
              ];
        const item = pctItems[randInt(0, pctItems.length - 1)];
        state.currentFrac = { type: 'percent', ...item };

        document.getElementById('frac-mode-badge').textContent = '💯 Bråk & Procent (%)';
        document.getElementById('frac-question-text').innerHTML = `Hur många procent (%) motsvarar ${formatFractionHTML(item.n, item.d)} ?`;
        visEl.innerHTML = renderPizzaSVG(item.d, Array.from({ length: item.n }, (_, i) => i), false, '', 160);

        setHintSteps('frac', [
            `<p>En hel pizza är alltid <strong>100 %</strong>.</p>`,
            `<p>Dela 100 % i <strong>${item.d} lika delar</strong>: varje del är <strong>${100 / item.d} %</strong>. Med <strong>${item.n}</strong> delar blir det <strong>${item.pct} %</strong>!</p>`
        ]);

        if (state.inputModes.frac === 'choice') {
            optsEl.classList.remove('hidden');
            typeEl.classList.add('hidden');
            const pool = state.difficulty === 'hard'
                ? [5, 10, 15, 20, 25, 30, 35, 40, 60, 70, 75, 80, 90]
                : [10, 20, 25, 40, 50, 75, 100];
            const set = new Set([item.pct]);
            while (set.size < 4) set.add(pool[randInt(0, pool.length - 1)]);
            const shuffled = shuffleArray([...set]);
            state.currentFrac.choices = shuffled;
            optsEl.innerHTML = shuffled.map((p, idx) => `
                <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                    ${p}%
                </button>
            `).join('');
        } else {
            optsEl.classList.add('hidden');
            typeEl.classList.remove('hidden');
            document.getElementById('frac-type-stack-wrap').classList.add('hidden');
            document.getElementById('frac-type-pct-wrap').classList.remove('hidden');
            document.getElementById('frac-type-pct-wrap').classList.add('flex');
            document.getElementById('frac-type-pct-unit').textContent = '%';
            const inp = document.getElementById('frac-input-pct');
            inp.value = '';
            inp.focus();
        }
    }
}

// Monterar aktuell del av bråkuppgiften. Pizzan är densamma i alla
// delar — bara frågan, svaret och hinten byts. state.currentFrac.num/den
// sätts till DELENS facit så att checkFracChoice/checkFracTyped fungerar
// oförändrade.
function mountFracPart() {
    const task = state.fracTask;
    const part = task.parts[task.partIdx];
    state.currentFrac = { type: 'frac', num: part.answer.n, den: part.answer.d, treat: task.treat };

    const optsEl = document.getElementById('frac-options');
    const typeEl = document.getElementById('frac-type-wrap');
    document.getElementById('frac-mode-badge').textContent = '🍕 Bråkform';
    document.getElementById('frac-question-text').textContent = part.qText;
    document.getElementById('frac-visual-container').innerHTML = task.pizza;
    setHintSteps('frac', part.hints);

    if (state.inputModes.frac === 'choice') {
        optsEl.classList.remove('hidden');
        typeEl.classList.add('hidden');
        const den = task.den;
        const dens = state.difficulty === 'easy' ? [2, 3, 4] : (state.difficulty === 'medium' ? [3, 4, 5, 6, 8] : [5, 6, 8, 9, 10, 12]);
        const choices = [{ n: part.answer.n, d: part.answer.d }];
        // smarta distraktorer först: täljaren från "syskonfrågan" (den som
        // nyss frågades) och den inverterade — vanligaste tankefelen
        const siblings = [
            { n: task.num, d: den },           // den färgade delen
            { n: den - task.num, d: den },     // den ofärgade delen
            { n: part.answer.d, d: part.answer.n }, // inverterad
        ];
        for (const sib of siblings) {
            if (choices.length >= 4) break;
            if (sib.n >= 1 && sib.n <= sib.d + 1 && !choices.some(c => c.n === sib.n && c.d === sib.d)) choices.push(sib);
        }
        let guard = 0;
        while (choices.length < 4 && guard++ < 100) {
            const cd = dens[randInt(0, dens.length - 1)];
            const cn = randInt(1, cd);
            if (!choices.some(c => c.n === cn && c.d === cd)) choices.push({ n: cn, d: cd });
        }
        const shuffled = shuffleArray(choices);
        state.currentFrac.choices = shuffled;
        optsEl.innerHTML = shuffled.map((c, idx) => `
            <button onclick="checkFracChoice(${idx})" class="btn-3d bg-white hover:bg-pink-50 border-3 border-pink-300 rounded-2xl py-3.5 font-display font-bold text-2xl text-slate-900">
                ${formatFractionHTML(c.n, c.d)}
            </button>
        `).join('');
    } else {
        optsEl.classList.add('hidden');
        typeEl.classList.remove('hidden');
        document.getElementById('frac-input-num').value = '';
        document.getElementById('frac-input-den').value = '';
        document.getElementById('frac-input-num').focus();
    }
    renderTaskProgress('frac', task);
}

export function fracNext() {
    playSound('click');
    if (taskNext('frac', generateFracQuestion) === 'advance') mountFracPart();
}

export function toggleTwinSlice(idx) {
    if (!document.getElementById('frac-next-wrap').classList.contains('hidden')) return;
    playSound('click');
    const pos = state.twinSelected.indexOf(idx);
    if (pos >= 0) state.twinSelected.splice(pos, 1);
    else state.twinSelected.push(idx);
    if (state.renderTwinBox) state.renderTwinBox();
}

export function checkFracTwins() {
    if (!document.getElementById('frac-next-wrap').classList.contains('hidden')) return;
    const { n1, d1, d2, targetCount } = state.currentFrac;
    if (state.twinSelected.length === targetCount) {
        addReward(2);
        showFeedback('frac-feedback', true, `👯 Mitt i prick! ${formatFractionHTML(n1, d1)} är lika mycket som ${formatFractionHTML(targetCount, d2)}!`);
        document.getElementById('frac-next-wrap').classList.remove('hidden');
    } else {
        resetStreak();
        showFeedback('frac-feedback', false, `🤔 Du har färglagt ${state.twinSelected.length} bitar – jämför storleken med den vänstra pizzan och försök igen!`);
    }
}

export function checkFracChoice(idx) {
    if (!document.getElementById('frac-next-wrap').classList.contains('hidden')) return;
    const cur = state.currentFrac;
    const picked = cur.choices[idx];
    let ok = false;
    if (cur.type === 'frac') ok = picked.n === cur.num && picked.d === cur.den;
    else if (cur.type === 'mixed') ok = picked.w === cur.whole && picked.n === cur.num && picked.d === cur.den;
    else if (cur.type === 'percent') ok = picked === cur.pct;
    else if (cur.type === 'percentof') ok = picked === cur.answer;
    else if (cur.type === 'change') ok = picked === cur.answer;
    else if (cur.type === 'arith') ok = picked.n === cur.ansNum && picked.d === cur.ansDen;

    if (ok) {
        if (cur.type === 'frac' && state.fracTask) {
            taskPartCorrect('frac', state.fracTask, '🎉 Helt rätt! Snyggt avläst!');
        } else {
            addReward(1);
            showFeedback('frac-feedback', true, '🎉 Helt rätt! Snyggt avläst!');
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        }
    } else {
        resetStreak();
        const trapMsg = cur.trapFeedback && cur.trapFeedback[picked];
        showFeedback('frac-feedback', false, trapMsg || '🤔 Inte riktigt – kika på bitarna under "💡 Visa hur man tänker"!');
    }
}

export function checkFracTyped() {
    if (!document.getElementById('frac-next-wrap').classList.contains('hidden')) return;
    const cur = state.currentFrac;
    if (cur.type === 'frac') {
        const n = parseInt(document.getElementById('frac-input-num').value, 10);
        const d = parseInt(document.getElementById('frac-input-den').value, 10);
        if (n === cur.num && d === cur.den) {
            if (state.fracTask) {
                taskPartCorrect('frac', state.fracTask, `🎉 Rätt! ${formatFractionHTML(cur.num, cur.den)} stämmer!`);
            } else {
                addReward(2);
                showFeedback('frac-feedback', true, `🎉 Rätt! ${formatFractionHTML(cur.num, cur.den)} stämmer!`);
                document.getElementById('frac-next-wrap').classList.remove('hidden');
            }
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, '🤔 Kolla täljaren där uppe och nämnaren där nere!');
        }
    } else if (cur.type === 'mixed') {
        const w = parseInt(document.getElementById('frac-input-whole').value, 10);
        const n = parseInt(document.getElementById('frac-input-num').value, 10);
        const d = parseInt(document.getElementById('frac-input-den').value, 10);
        if (w === cur.whole && n === cur.num && d === cur.den) {
            addReward(2);
            showFeedback('frac-feedback', true, `🎉 Rätt! ${formatMixedHTML(cur.whole, cur.num, cur.den)} stämmer!`);
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, '🤔 Räkna de hela pizzorna först och sedan bråkdelen!');
        }
    } else if (cur.type === 'percent') {
        const p = parseInt(document.getElementById('frac-input-pct').value, 10);
        if (p === cur.pct) {
            addReward(2);
            showFeedback('frac-feedback', true, `🎉 Rätt! ${cur.pct} % stämmer!`);
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, '🤔 Kom ihåg att en hel = 100 %!');
        }
    } else if (cur.type === 'percentof') {
        const v = parseInt(document.getElementById('frac-input-pct').value, 10);
        if (v === cur.answer) {
            addReward(2);
            showFeedback('frac-feedback', true, `🎉 Rätt! ${cur.pct} % av ${cur.amount} är ${cur.answer} ${cur.unit}!`);
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, `🤔 Dela ${cur.amount} i ${cur.d} lika delar först – hur stor är varje del?`);
        }
    } else if (cur.type === 'change') {
        const v = parseInt(document.getElementById('frac-input-pct').value, 10);
        if (isNaN(v)) {
            showFeedback('frac-feedback', false, '✍️ Skriv ett tal i rutan först!');
            return;
        }
        const fmtK = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        if (v === cur.answer) {
            addReward(2);
            showFeedback('frac-feedback', true, `🎉 Rätt! ${fmtK(cur.amount)} ${cur.isInc ? '+' : '−'} ${fmtK(cur.part)} = <strong>${fmtK(cur.answer)}</strong> ${cur.unit}!`);
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        } else if (v === cur.part) {
            resetStreak();
            showFeedback('frac-feedback', false, `🪤 Det där är bara ${cur.isInc ? 'höjningen' : 'rabatten'}! ${cur.pct} % av ${fmtK(cur.amount)} är visst ${fmtK(cur.part)} — men vad blir det <strong>nya</strong> värdet?`);
        } else if (v === (cur.isInc ? cur.amount - cur.part : cur.amount + cur.part)) {
            resetStreak();
            showFeedback('frac-feedback', false, `🪤 Fel håll! Värdet <strong>${cur.isInc ? 'ökar' : 'minskar'}</strong> — ${cur.isInc ? 'lägg till' : 'dra ifrån'} istället!`);
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, `🤔 Två steg: räkna först ut ${cur.pct} % av ${fmtK(cur.amount)}, ${cur.isInc ? 'lägg sen till det' : 'dra sen ifrån det'}!`);
        }
    } else if (cur.type === 'arith') {
        const n = parseInt(document.getElementById('frac-input-num').value, 10);
        const d = parseInt(document.getElementById('frac-input-den').value, 10);
        if (!isNaN(n) && !isNaN(d) && d !== 0 && n * cur.ansDen === cur.ansNum * d) {
            addReward(2);
            const same = n === cur.ansNum && d === cur.ansDen;
            showFeedback('frac-feedback', true, same
                ? `🎉 Rätt! ${formatFractionHTML(cur.ansNum, cur.ansDen)} stämmer!`
                : `🎉 Rätt – och ${formatFractionHTML(n, d)} är lika mycket som ${formatFractionHTML(cur.ansNum, cur.ansDen)}!`);
            document.getElementById('frac-next-wrap').classList.remove('hidden');
        } else {
            resetStreak();
            showFeedback('frac-feedback', false, cur.d1 === cur.d2
                ? '🤔 Samma nämnare – räkna bara på täljarna!'
                : `🤔 Förläng bråken så de får samma nämnare (${cur.cd}) först!`);
        }
    }
}

// "Visa mig": pizzan delas upp och bitarna fylls i – täljare/nämnare
// blir konkreta. Spelas i den delade demo-overlaysn (js/demo.js).
// 📈 Procentuell förändring: baren är helheten, procentbiten växer på
// eller försvinner — och fällan att svara med bara förändringen avfärdas.
function buildFracChangeDemo() {
    const seg = (label, color, delay, w) =>
        `<div class="demo-pop flex items-center justify-center font-extrabold text-white text-xs sm:text-sm rounded-xl h-14" style="background:${color};width:${w}%;animation-delay:${delay}s">${label}</div>`;
    const popEq = (txt, delay) => `<div class="demo-pop font-display font-extrabold text-xl sm:text-2xl text-pink-800 mt-2" style="animation-delay:${delay}s">${txt}</div>`;
    const wholeBar = `
        <div class="w-full max-w-md mx-auto">
            <div class="demo-pop flex h-14 rounded-xl overflow-hidden border-2 border-amber-400" style="animation-delay:0.2s">
                <div class="bg-amber-400 flex items-center justify-center font-extrabold text-amber-950 text-sm w-full">400 kr — hela priset</div>
            </div>
        </div>`;
    const splitBar = `
        <div class="w-full max-w-md mx-auto">
            <div class="flex gap-1">
                ${seg('100', '#fbbf24', 0.2, 25)}${seg('100', '#fbbf24', 0.6, 25)}${seg('100', '#fbbf24', 1.0, 25)}${seg('100', '#f59e0b', 1.4, 25)}
            </div>
            <div class="demo-pop text-xs font-extrabold text-pink-900 mt-1.5" style="animation-delay:1.8s">25 % = en fjärdedel — varje bit är 400 ÷ 4 = 100 kr!</div>
        </div>`;
    const reaBar = `
        <div class="w-full max-w-md mx-auto">
            <div class="flex gap-1 items-end">
                ${seg('100', '#fbbf24', 0.1, 25)}${seg('100', '#fbbf24', 0.1, 25)}${seg('100', '#fbbf24', 0.1, 25)}
                <div class="demo-fly-down flex items-center justify-center font-extrabold text-white text-xs rounded-xl h-14 opacity-70" style="background:#f43f5e;width:25%;animation-delay:0.9s;transform:translateY(14px) rotate(6deg)">−100</div>
            </div>
            ${popEq('400 − 100 = <strong>300 kr</strong> — det är reapriset!', 1.6)}
        </div>`;
    const incBar = `
        <div class="w-full max-w-md mx-auto">
            <div class="flex gap-1">
                <div class="demo-pop flex items-center justify-center font-extrabold text-white text-xs sm:text-sm rounded-xl h-14" style="background:#fbbf24;width:82%;animation-delay:0.2s;color:#78350f">20 000 kr</div>
                <div class="demo-pop flex items-center justify-center font-extrabold text-white text-xs rounded-xl h-14" style="background:#10b981;width:18%;animation-delay:1.0s">+2 000</div>
            </div>
            <div class="demo-pop text-xs font-extrabold text-emerald-900 mt-1.5" style="animation-delay:1.5s">10 % av 20 000 = 2 000 — den gröna biten växer PÅ lönen!</div>
            ${popEq('20 000 + 2 000 = <strong>22 000 kr</strong>', 2.0)}
        </div>`;
    return { steps: [
        { text: `<p>Tänk på priset som en <strong>hel bar</strong>! Procentuell förändring betyder att en bit av baren antingen <strong>försvinner</strong> (rea!) eller <strong>växer på</strong> (löneökning!).</p>`,
          html: wholeBar },
        { text: `<p>Först måste vi hitta <strong>procentbiten</strong>. 25 % är en fjärdedel — så baren delas i <strong>4 lika bitar</strong>. Varje bit är 400 ÷ 4 = <strong>100 kr</strong>!</p>`,
          html: splitBar },
        { text: `<p>Vid <strong>rea</strong> försvinner procentbiten! Titta hur 100-kronorsbiten åker av — det som blir kvar är det nya priset:</p>`,
          html: reaBar },
        { text: `<p>Vid <strong>ökning</strong> är det tvärtom — procentbiten <strong>växer på</strong> baren! Lön 20 000 kr med 10 % ökning:</p>`,
          html: incBar },
        { text: `<p>Se upp för klassikern! Många svarar med <strong>bara förändringen</strong> — men frågan är det <strong>nya</strong> värdet. Rabatten är 100 kr, men priset är 300!</p>`,
          warn: true,
          html: `
            <div class="flex flex-col items-center gap-3 my-2">
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white line-through opacity-60" style="background:#94a3b8;animation-delay:0.2s">Svara bara förändringen</div>
                <div class="demo-pop text-2xl" style="animation-delay:0.6s">❌</div>
              </div>
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white" style="background:#16a34a;animation-delay:0.9s">Förändra utgångsvärdet!</div>
                <div class="demo-pop text-2xl" style="animation-delay:1.2s">✅</div>
              </div>
            </div>` },
        { text: `<p><strong>Din tur!</strong> Lina tjänar 100 kr i timmen. Hon får 10 % löneökning. Vad blir hennes nya timlön?</p>`,
          html: `<div class="flex justify-center items-center gap-3 flex-wrap my-2">
              <div class="font-display font-extrabold text-xl text-white bg-amber-500 rounded-2xl px-4 py-2.5 shadow">100 kr</div>
              <div class="demo-pop font-extrabold text-emerald-600 text-lg" style="animation-delay:0.4s">+10 %</div>
              <div class="text-2xl text-pink-400 font-extrabold">➔</div>
              <div class="font-display font-extrabold text-xl text-pink-700 bg-pink-100 border-2 border-dashed border-pink-400 rounded-2xl px-4 py-2.5">? kr</div>
          </div>`,
          guess: { options: [
              { label: '10 kr', ok: false },
              { label: '110 kr', ok: true },
              { label: '90 kr', ok: false },
          ] },
          doneText: `110 kr! 10 % av 100 = 10 kr i ökning — men den ska LÄGGAS TILL: 100 + 10 = 110. (10 kr var bara höjningen — fällan!) 🎉` },
    ] };
}

export function buildFracDemoSteps() {
    if (state.fracSubMode === 'change') return buildFracChangeDemo();
    const den = 4, num = 3;
    const sel = (n) => Array.from({ length: n }, (_, i) => i);
    const pizza = (selArr, anim) => `<div class="flex justify-center">${renderPizzaSVG(den, selArr, false, '', 195, anim)}</div>`;
    // Bråket med färgkodade etiketter: rosa = fyllda bitar, amber = alla delar.
    const fracCard = (n, d, nLbl, dLbl) => `
        <div class="inline-flex items-center gap-4 bg-white border-2 border-pink-200 rounded-3xl px-5 py-2">
            <div class="flex flex-col items-center font-display font-bold leading-none">
                <span class="text-4xl text-rose-500">${n}</span>
                <span class="w-12 h-1 bg-slate-800 rounded my-1"></span>
                <span class="text-4xl text-amber-600">${d}</span>
            </div>
            <div class="flex flex-col justify-between self-stretch py-0.5 text-left">
                <span class="demo-tag" style="background:#ffe4e6;color:#be123c">⬅ täljare: bitarna vi tar</span>
                <span class="demo-tag" style="background:#fef3c7;color:#92400e">⬅ nämnare: alla delar</span>
            </div>
        </div>`;
    return { steps: [
        { text: `<p>En hel pizza! 🍕 Ingen bit saknas – den är <strong>en hel</strong>.</p>`,
          html: `<div class="demo-pop flex justify-center">${renderPizzaSVG(1, [0], false, '', 195)}</div>` },
        { text: `<p>Vi <strong>delar</strong> pizzan i <strong>${den} lika stora bitar</strong>.</p>`,
          html: pizza([], { popAll: true }) },
        { text: `<p>Varje bit är <strong>en fjärdedel</strong> – det skriver vi ${formatFractionHTML(1, den)}.</p>`,
          html: pizza([0], { popIdx: 0, spotIdx: 0 }) },
        { text: `<p>Nu tar vi <strong>${num} bitar</strong> – räkna med: en… två… tre! <strong>Tre av fyra delar.</strong></p>`,
          html: pizza(sel(num), { staggerFrom: 0, spotIdx: num - 1 }) + fracCard(num, den, 'täljare: bitarna vi tar', 'nämnare: alla delar') },
        { text: `<p>Många skriver bråket <strong>baklänges</strong>! Nämnaren står <strong>under</strong> strecket: ${formatFractionHTML(num, den)} betyder ${num} av ${den} delar – <strong>inte</strong> ${formatFractionHTML(den, num)}!</p>`,
          warn: true,
          html: `<div class="flex items-center justify-center gap-8 font-display font-bold text-4xl">
              <span class="text-emerald-600">${formatFractionHTML(num, den)} ✓</span>
              <span class="text-red-400 line-through opacity-70">${formatFractionHTML(den, num)} ✗</span>
          </div>` },
        { text: `<p><strong>Din tur!</strong> Vilket bråk visar pizzan? <span class="demo-tag" style="background:#ffe4e6;color:#be123c">räkna fyllda bitar ↑</span> <span class="demo-tag" style="background:#fef3c7;color:#92400e">alla delar ↓</span></p>`,
          html: `<div class="flex justify-center">${renderPizzaSVG(den, sel(num), false, '', 185)}</div>` +
                fracCard('?', '?', 'fyllda bitar', 'alla delar'),
          guess: { options: [
              { label: formatFractionHTML(den, num), ok: false },
              { label: formatFractionHTML(num, den), ok: true },
              { label: formatFractionHTML(num, den + 3), ok: false },
          ] },
          doneText: `${formatFractionHTML(num, den)} – ${num} av ${den} delar! 🎉` },
    ] };
}
