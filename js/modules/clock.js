// js/modules/clock.js — autogenererad av split.py från original.html
import { addReward, playSound, resetStreak, state } from '../core.js';
import { setHintSteps, moduleHintsData } from '../hints.js';
import { randInt, showFeedback, shuffleArray } from '../utils.js';
import { renderTaskProgress, taskPartCorrect, taskNext, hideTaskProgress } from '../taskflow.js';
import { renderClockSVG } from '../visuals.js';

export function formatDigitalTime(h, m) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function toggleClockMinutes() {
    playSound('click');
    state.clockShowMinutes = !state.clockShowMinutes;
    // rendera om den synliga frågeklockan med aktuella tider
    const cur = state.currentClock;
    const svgEl = document.getElementById('clock-svg-container');
    if (svgEl && cur && svgEl.querySelector('svg')) {
        svgEl.innerHTML = renderClockSVG(cur.dispH !== undefined ? cur.dispH : cur.h, cur.dispM !== undefined ? cur.dispM : cur.m, 190, false, null, { allMinCounts: state.clockShowMinutes });
    }
    updClockMinBtn();
}

function syncClockMinBtnVisibility() {
    const hasSvg = !!document.querySelector('#clock-svg-container svg');
    const btn = document.getElementById('clock-minutes-toggle');
    if (btn) btn.classList.toggle('hidden', !hasSvg);
}

function updClockMinBtn() {
    const btn = document.getElementById('clock-minutes-toggle');
    if (btn) btn.innerHTML = state.clockShowMinutes ? '🔵 Dölj minuter' : '🔵 Visa minuter (5, 10, 15…)';
}

export function setClockSubMode(mode) {
    playSound('click');
    state.clockSubMode = mode;
    ['mix', 'read', 'digital', 'words', 'jump', 'convert', 'sandbox', 'set', 'tri'].forEach(m => {
        const btn = document.getElementById(`clock-sub-${m}`);
        if (!btn) return;
        btn.className = 'px-3 py-1 rounded-xl text-xs sm:text-sm font-extrabold ' +
            (m === mode ? 'bg-violet-600 text-white' : 'bg-white border border-violet-200 text-slate-700');
    });
    document.getElementById('clock-quiz-card').classList.toggle('hidden', mode === 'sandbox');
    document.getElementById('clock-sandbox-card').classList.toggle('hidden', mode !== 'sandbox');
    if (mode === 'sandbox') renderSandboxClock();
    else generateClockQuestion();
}


// Tidshopp-aritmetik: räknar framåt/bakåt från en visad tid.
// use24 = eftermiddagens 24-timmarsvisning, annars 12-timmarscykel.
function shiftClock(dispH, m, delta, use24) {
    const base = dispH * 60 + m + delta;
    if (use24) {
        const t = ((base % 1440) + 1440) % 1440;
        return { h: Math.floor(t / 60), m: t % 60 };
    }
    const t = ((base % 720) + 720) % 720;
    return { h: ((Math.floor(t / 60) + 11) % 12) + 1, m: t % 60 };
}

// Distraktorer nära svaret — tio/minut-timmesfel tvingar precis avläsning.
function clockTimeChoices(h, m, use24) {
    const set = new Set([formatDigitalTime(h, m)]);
    let guard = 0;
    while (set.size < 4 && guard++ < 80) {
        const offset = [-60, -30, -15, -10, -5, 5, 10, 15, 30, 60][randInt(0, 9)];
        const c = shiftClock(h, m, offset, use24);
        set.add(formatDigitalTime(c.h, c.m));
    }
    return shuffleArray([...set]);
}

export function generateClockQuestion() {
    generateClockQuestionInner();
    syncClockMinBtnVisibility();
}

function generateClockQuestionInner() {
    state.clockTask = null;
    hideTaskProgress('clock');
    document.getElementById('clock-feedback').classList.add('hidden');
    document.getElementById('clock-next-wrap').classList.add('hidden');
    const typeWrapReset = document.getElementById('clock-type-wrap');
    if (typeWrapReset) typeWrapReset.classList.add('hidden');
    const optReset = document.getElementById('clock-options');
    if (optReset) optReset.classList.remove('hidden');

    const isHard = state.difficulty === 'hard';
    let mode = state.clockSubMode;
    if (mode === 'mix') {
        const r = Math.random();
        mode = r < 0.3 ? 'read' : r < 0.5 ? 'digital' : r < 0.7 ? 'words' : r < 0.85 ? 'jump' : 'convert';
    }
    if (mode === 'digital' || mode === 'words') {
        generateClockVisualQuestion(mode);
        return;
    }
    if (mode === 'set') { generateClockSetQuestion(); return; }
    if (mode === 'tri') { generateClockTriQuestion(); return; }
    const hintLabelEl = document.getElementById('clock-hint-label');
    if (hintLabelEl) {
        const labels = {
            read: 'Visa hur man läser av klockan',
            digital: 'Visa hur man matchar klockorna',
            words: 'Visa hur man tänker',
            jump: 'Visa hur man räknar tiden',
            convert: 'Visa hur man omvandlar'
        };
        hintLabelEl.textContent = labels[mode] || 'Visa hur man tänker';
    }
    const legendEl = document.getElementById('clock-hands-legend');
    if (legendEl) legendEl.classList.toggle('hidden', mode === 'convert');
    const imToggle = document.getElementById('clock-inputmode-toggle');
    if (imToggle) {
        imToggle.classList.toggle('hidden', mode !== 'convert');
        imToggle.classList.toggle('flex', mode === 'convert');
    }
    if (mode === 'convert') {
        generateClockConvertQuestion();
        return;
    }
    delete moduleHintsData['clock:concept'];

    const h = randInt(1, 12);
    const minsPool = state.difficulty === 'easy'
        ? [0, 30]
        : (state.difficulty === 'medium'
            ? [0, 15, 30, 45]
            : [3, 7, 12, 18, 23, 27, 34, 38, 42, 47, 53, 58]);
    const m = minsPool[randInt(0, minsPool.length - 1)];

    if (mode === 'read') {
        const isAfternoon = isHard && Math.random() < 0.65;
        const dispH = isAfternoon ? (h === 12 ? 12 : h + 12) : (isHard && h === 12 ? 0 : h);
        const use24 = isAfternoon;

        // Uppgiften: SAMMA klockslag hela vägen. Först avläsning, sen
        // tidshopp framåt — och på Medel/Utmaning bakåt. Kedjan är
        // beroende: läser man av fel i a) faller resten, precis som
        // flerdelade uppgifter på NP.
        const jumpPool = state.difficulty === 'easy' ? [30, 60]
            : (state.difficulty === 'medium' ? [15, 30, 45] : [20, 25, 35, 40, 50]);
        const jumpF = jumpPool[randInt(0, jumpPool.length - 1)];
        let jumpB = jumpPool[randInt(0, jumpPool.length - 1)];
        if (jumpB === jumpF && jumpPool.length > 1) jumpB = jumpPool[(jumpPool.indexOf(jumpF) + 1) % jumpPool.length];

        const clockFace = renderClockSVG(h, m, 195, false, null, { allMinCounts: state.clockShowMinutes });
        const readAns = formatDigitalTime(dispH, m);
        const tod = timeOfDayDefinite(dispH);

        const jumpHints = (delta, forward) => {
            const res = shiftClock(dispH, m, delta, use24);
            const resStr = formatDigitalTime(res.h, res.m);
            const exH = Math.floor(delta / 60), exM = delta % 60;
            return [
                `<p>Klockan är <strong>${readAns}</strong> — det läste du av i del a)! Nu hoppar vi <strong>${delta} minuter ${forward ? 'FRAMÅT' : 'BAKÅT'}</strong> i tiden.</p>`,
                `<p>${delta >= 60 ? `Dela upp: ${delta} min = <strong>${exH} tim${exM > 0 ? ` och ${exM} min` : ''}</strong>. ` : ''}Räkna ${forward ? 'framåt' : 'bakåt'} från ${readAns} ➔ <strong>${resStr}</strong>!</p>
                 <div class="flex justify-center items-center gap-3 my-1">${renderClockSVG(h, m, 100)}<span class="font-display font-bold text-2xl text-slate-400">➔</span>${renderClockSVG(((res.h % 12) || 12), res.m, 100)}</div>
                 <p class="text-center text-xs font-bold text-slate-500">Visarna rör sig ${forward ? 'medurs' : 'moturs'} — så ser klockan ut när den är ${resStr}!</p>`
            ];
        };

        const parts = [
            {
                qText: `Hur mycket är klockan på ${tod}?`,
                ansH: dispH, ansM: m,
                hints: [
                    `<p>Titta på den <strong class="text-rose-600">korta röda timvisaren</strong>: den pekar på <strong>${h}</strong>${isAfternoon ? ` (på eftermiddagen plussar vi på 12: <strong>${h} + 12 = ${dispH}</strong>)` : ''}.</p>
                     <div class="flex justify-center my-1">${renderClockSVG(h, m, 110, false, 'hour')}</div>`,
                    `<p>Räkna minutstrecken på den <strong class="text-sky-600">långa blå minutvisaren</strong>: <strong>${String(m).padStart(2, '0')} minuter</strong> ➔ Klockan är <strong>${readAns}</strong>!</p>
                     <div class="flex justify-center my-1">${renderClockSVG(h, m, 110, false, 'min')}</div>`
                ],
            },
            {
                qText: `Titta på klockan igen — hur mycket är den om ${jumpF} minuter?`,
                ...shiftClock(dispH, m, jumpF, use24),
                hints: jumpHints(jumpF, true),
            },
        ];
        parts[1].ansH = parts[1].h; parts[1].ansM = parts[1].m;
        if (state.difficulty !== 'easy') {
            const back = shiftClock(dispH, m, -jumpB, use24);
            parts.push({
                qText: `Och hur mycket VAR klockan för ${jumpB} minuter sedan?`,
                ansH: back.h, ansM: back.m,
                hints: jumpHints(jumpB, false),
            });
        }

        state.clockTask = { parts, partIdx: 0, kind: 'clock-read', h, m, clockFace, use24 };
        mountClockReadPart();
        } else {
        const jumpMins = state.difficulty === 'easy'
            ? 30
            : (state.difficulty === 'medium' ? [15, 30, 45][randInt(0, 2)] : [75, 85, 95, 110, 135][randInt(0, 4)]);
        const startMins = isHard ? [15, 25, 35, 40, 45, 50][randInt(0, 5)] : m;
        const totalMins = h * 60 + startMins + jumpMins;
        const endH = ((Math.floor(totalMins / 60) - 1) % 12) + 1;
        const endM = totalMins % 60;
        const ansStr = formatDigitalTime(endH, endM);

        state.currentClock = { mode: 'jump', h, m: startMins, jumpMins, ansStr };
        document.getElementById('clock-mode-badge').textContent = '⏩ Tidshopp';
        document.getElementById('clock-question-text').textContent = `Klockan är ${formatDigitalTime(h, startMins)}. Hur mycket är hon om ${jumpMins} minuter?`;
        document.getElementById('clock-svg-container').innerHTML = renderClockSVG(h, startMins, 185, false, null, { allMinCounts: state.clockShowMinutes });

        const extraH = Math.floor(jumpMins / 60);
        const extraM = jumpMins % 60;
        setHintSteps('clock', [
            `<p>Dela upp <strong>${jumpMins} minuter</strong> i timmar och minuter: <strong>${extraH > 0 ? `${extraH} tim och ` : ''}${extraM} min</strong> (60 min = 1 timme).</p>`,
            `<p>Starta på <strong>${formatDigitalTime(h, startMins)}</strong> och hoppa framåt ➔ <strong>${ansStr}</strong>!</p>`
        ]);

        const set = new Set([ansStr]);
        while (set.size < 4) {
            const offset = [-30, -15, -10, 10, 15, 30, 60][randInt(0, 6)];
            const tM = h * 60 + startMins + jumpMins + offset;
            const cH = ((Math.floor((tM + 720) / 60) - 1) % 12) + 1;
            const cM = (tM + 720) % 60;
            set.add(formatDigitalTime(cH, cM));
        }
        const shuffled = shuffleArray([...set]);
        state.currentClock.choices = shuffled;
        document.getElementById('clock-options').innerHTML = shuffled.map((tStr, idx) => `
            <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                ${tStr}
            </button>
        `).join('');
    }
}

// Monterar aktuell del av klockuppgiften. Klockans urtavla är densamma
// i alla delar — frågan, facit och distraktorer byts per del.
function mountClockReadPart() {
    const task = state.clockTask;
    const part = task.parts[task.partIdx];
    const use24 = task.use24;
    const ansStr = formatDigitalTime(part.ansH, part.ansM);

    state.currentClock = { mode: 'read', h: task.h, m: task.m, ansStr, choices: clockTimeChoices(part.ansH, part.ansM, use24) };

    document.getElementById('clock-mode-badge').textContent = `🕒 Klockslag (${timeOfDayName(part.ansH)})`;
    document.getElementById('clock-question-text').textContent = part.qText;
    document.getElementById('clock-svg-container').innerHTML = task.clockFace;
    setHintSteps('clock', part.hints);
    document.getElementById('clock-options').innerHTML = state.currentClock.choices.map((tStr, idx) => `
        <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
            ${tStr}
        </button>
    `).join('');
    renderTaskProgress('clock', task);
}

export function clockNext() {
    playSound('click');
    if (taskNext('clock', generateClockQuestion) === 'advance') mountClockReadPart();
}

// Vanliga felsvar: fel timme, "över"↔"i"-spegling, halvtimmesfel.
function clockPerturbations(h, m) {
    const cands = [
        [h, (m + 30) % 60],
        [h === 12 ? 1 : h + 1, m],
        [h === 1 ? 12 : h - 1, m],
        [h, 60 - m],
        [h, (m + 15) % 60],
        [h, (m + 45) % 60],
        [h === 12 ? 1 : h + 1, (m + 30) % 60],
    ];
    const seen = new Set([h * 60 + m]);
    const out = [];
    for (const [dh, dm] of cands) {
        const key = dh * 60 + dm;
        if (!seen.has(key)) { seen.add(key); out.push({ h: dh, m: dm }); }
    }
    return out;
}

function wordMinuteRule(h, m) {
    const names = ['tolv', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv'];
    const cur = names[h % 12 || 12];
    const next = names[(h % 12) + 1];
    if (m === 0) return `Minutvisaren rakt upp på 12 ➔ "<strong>Klockan ${cur}</strong>" – hela timmen!`;
    if (m === 30) return `"<strong>Halv ${next}</strong>" = halvvägs mot ${next} – visaren rakt ner på 6.`;
    if (m === 25) return `25 minuter är <strong>fem i halv ${next}</strong> – fem minuter kvar till halv ${next}.`;
    if (m === 35) return `35 minuter är <strong>fem över halv ${next}</strong> – fem minuter efter halv ${next}.`;
    if (m < 30) return `"<strong>Över</strong>" säger vi när klockan passerat hela timmen: ${m} minuter efter ${cur}.`;
    return `"<strong>I</strong>" säger vi när vi närmar oss nästa timme: ${60 - m} minuter kvar till ${next}.`;
}

// 'digital': digital tid → välj urtavla. 'words': klocka/ord/digital i tre riktningar.
function generateClockVisualQuestion(mode) {
    const isHard = state.difficulty === 'hard';
    const h = randInt(1, 12);
    const mPool = mode === 'words'
        ? (state.difficulty === 'easy' ? [0, 15, 30, 45] : CLOCK_WORD_MINS)
        : (state.difficulty === 'easy' ? [0, 30]
            : (state.difficulty === 'medium' ? [0, 15, 30, 45] : CLOCK_WORD_MINS));
    const m = mPool[randInt(0, mPool.length - 1)];
    const word = describeTimeInWords(h, m);
    const isAfternoon = isHard && Math.random() < 0.5;
    const dispH = isAfternoon ? (h === 12 ? 12 : h + 12) : (isHard && h === 12 ? 0 : h);
    const digStr = formatDigitalTime(dispH, m);

    const badgeEl = document.getElementById('clock-mode-badge');
    const qEl = document.getElementById('clock-question-text');
    const svgEl = document.getElementById('clock-svg-container');
    const optEl = document.getElementById('clock-options');

    const bigLabel = (txt) => `<div class="font-display font-extrabold text-4xl sm:text-5xl text-slate-900 tracking-wide bg-violet-50 border-3 border-violet-300 rounded-3xl px-7 py-6 inline-block">${txt}</div>`;
    const bigDigLabel = (txt) => `<div class="digital-lcd text-4xl sm:text-5xl bg-slate-900 border-3 border-slate-700 rounded-3xl px-7 py-6 inline-block shadow-inner">${txt}</div>`;
    const pairChoices = shuffleArray([{ h, m }, ...shuffleArray(clockPerturbations(h, m)).slice(0, 3)]);
    const clockButtons = pairChoices.map((p, idx) => `
        <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-3 flex justify-center items-center">
            ${renderClockSVG(p.h, p.m, 96)}
        </button>`).join('');
    const textButtons = (labels) => labels.map((w, idx) => `
        <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-4 px-2 font-display font-bold text-lg sm:text-xl text-slate-900">
            ${w}
        </button>`).join('');

    if (mode === 'digital') {
        badgeEl.textContent = `🖥️ Digital tid (${timeOfDayName(dispH)})`;
        qEl.textContent = 'Vilken klocka visar samma tid?';
        svgEl.innerHTML = bigDigLabel(digStr);
        state.currentClock = { mode, h, m, ansStr: formatDigitalTime(h, m), choices: pairChoices.map(p => formatDigitalTime(p.h, p.m)), ansLabel: `Rätt klocka! ${digStr} är ${word}` };
        optEl.innerHTML = clockButtons;
        setHintSteps('clock', [
            `<p>Den <strong class="text-rose-600">korta timvisaren</strong> ska peka mot <strong>${h}</strong>${isAfternoon ? ` (${dispH} på eftermiddagen = ${dispH} − 12 = <strong>${h}</strong>)` : ''}.</p>`,
            `<p>Den <strong class="text-sky-600">långa minutvisaren</strong> ska stå på <strong>${String(m).padStart(2, '0')} min</strong> ➔ ${digStr}!</p>`
        ]);
        return;
    }

    badgeEl.textContent = '💬 Tid med ord';
    const wt = ['c2w', 'w2c', 'w2d'][randInt(0, 2)];
    if (wt === 'c2w') {
        qEl.textContent = 'Vad heter tiden?';
        svgEl.innerHTML = renderClockSVG(h, m, 185, false, null, { allMinCounts: state.clockShowMinutes });
        const seen = new Set([word]);
        const wChoices = [word];
        for (const p of shuffleArray(clockPerturbations(h, m))) {
            const w = describeTimeInWords(p.h, p.m);
            if (!seen.has(w)) { seen.add(w); wChoices.push(w); }
            if (wChoices.length === 4) break;
        }
        while (wChoices.length < 4) {
            const w = describeTimeInWords(randInt(1, 12), CLOCK_WORD_MINS[randInt(0, CLOCK_WORD_MINS.length - 1)]);
            if (!seen.has(w)) { seen.add(w); wChoices.push(w); }
        }
        const shuffled = shuffleArray(wChoices);
        state.currentClock = { mode, h, m, ansStr: word, choices: shuffled, ansLabel: `Rätt! Klockan är ${digStr} – "${word}"` };
        optEl.innerHTML = textButtons(shuffled);
        setHintSteps('clock', [
            `<p>Minutvisaren pekar på <strong>${String(m).padStart(2, '0')} min</strong>. ${wordMinuteRule(h, m)}</p>`,
            `<p>➔ Tiden heter <strong>${word}</strong>!</p>`
        ]);
    } else if (wt === 'w2c') {
        qEl.textContent = 'Vilken klocka visar det?';
        svgEl.innerHTML = bigLabel(word);
        state.currentClock = { mode, h, m, ansStr: formatDigitalTime(h, m), choices: pairChoices.map(p => formatDigitalTime(p.h, p.m)), ansLabel: `Rätt! "${word}" är klockan ${digStr}` };
        optEl.innerHTML = clockButtons;
        setHintSteps('clock', [
            `<p>${wordMinuteRule(h, m)}</p>`,
            `<p>Kolla timvisaren också – den ska vara på väg mot <strong>${m >= 25 ? 'nästa' : 'den passerade'} timmen</strong> ➔ ${digStr}!</p>`
        ]);
    } else {
        qEl.textContent = `Vilken tid är det på ${timeOfDayDefinite(dispH)}?`;
        svgEl.innerHTML = bigLabel(word);
        const dChoices = pairChoices.map(p => {
            const pd = isAfternoon ? (p.h === 12 ? 12 : p.h + 12) : p.h;
            return formatDigitalTime(pd, p.m);
        });
        state.currentClock = { mode, h, m, ansStr: digStr, choices: dChoices, ansLabel: `Rätt! "${word}" är klockan ${digStr}` };
        optEl.innerHTML = dChoices.map((t, idx) => `
            <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                ${t}
            </button>`).join('');
        setHintSteps('clock', [
            `<p>${wordMinuteRule(h, m)}</p>`,
            `<p>Minutvisaren står på <strong>${String(m).padStart(2, '0')}</strong> och timmen är <strong>${dispH}</strong> ➔ ${digStr}!</p>`
        ]);
    }
}


// 🔁 Tidsomvandling: timmar ↔ minuter ↔ sekunder.
// Nyckelfällan genomgående: tiotalstänket (1 h = 100 min?) — distraktorerna
// bygger på just de naive svaren så feedbacken kan namnge fällan.
export function generateClockConvertQuestion() {
    const diff = state.difficulty;
    const types = diff === 'easy' ? ['hmin2min', 'min2s', 'hmin2min']
        : ['hmin2min', 'min2hmin', 'min2s', 's2min'];
    const type = types[randInt(0, types.length - 1)];

    const badgeEl = document.getElementById('clock-mode-badge');
    const qEl = document.getElementById('clock-question-text');
    const svgEl = document.getElementById('clock-svg-container');
    const optEl = document.getElementById('clock-options');
    badgeEl.textContent = '🔁 Tidsomvandling';

    const convVisual = (fromTxt, toUnit) => `
        <div class="flex items-center justify-center gap-3 sm:gap-4 flex-wrap">
            <div class="font-display font-extrabold text-2xl sm:text-3xl text-white bg-violet-500 rounded-2xl px-5 py-3 shadow">${fromTxt}</div>
            <div class="text-3xl text-violet-400 font-extrabold">➔</div>
            <div class="font-display font-extrabold text-2xl sm:text-3xl text-violet-700 bg-violet-100 border-2 border-dashed border-violet-400 rounded-2xl px-5 py-3">? ${toUnit}</div>
        </div>`;
    const optButtons = (labels) => labels.map((w, idx) => `
        <button onclick="checkClockChoice(${idx})" class="btn-3d bg-white hover:bg-violet-50 border-3 border-violet-300 rounded-2xl py-4 px-2 font-display font-bold text-lg sm:text-xl text-slate-900">
            ${w}
        </button>`).join('');
    const segBar = (parts) => `<div class="flex justify-center gap-1 my-2 flex-wrap">${parts.map(p =>
        `<div class="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-white" style="background:${p.c}">${p.t}</div>`).join('')}</div>`;

    let ansStr, choices, hintSteps, ansLabel;
    let convParts = null;
    let typedTrap = null;
    const trapFeedback = {};

    if (type === 'hmin2min') {
        // "Hur många minuter är 2 h 10 min?"
        const h = diff === 'easy' ? randInt(1, 3) : diff === 'medium' ? randInt(1, 3) : randInt(2, 6);
        const m = diff === 'easy' ? 0 : [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55][randInt(0, 10)];
        const total = h * 60 + m;
        ansStr = `${total} min`;
        const srcTxt = m === 0 ? `${h} h` : `${h} h ${m} min`;
        qEl.textContent = m === 0 ? `Hur många minuter är ${h} timme${h > 1 ? 'r' : ''}?` : `Hur många minuter är ${h} timmar och ${m} minuter?`;
        svgEl.innerHTML = convVisual(srcTxt, 'min');
        // Fällor: h*100 (tiotalstänk!), glömda minuter, ihopskrivna siffror (2 h 10 → 210)
        const traps = new Set();
        traps.add(`${h * 100 + m} min`);                              // 100-fällan!
        trapFeedback[`${h * 100 + m} min`] = `🪤 Det där är tiotalstänket! Tiden räknas inte i hundratal — <strong>1 timme = 60 minuter</strong>, inte 100.`;
        typedTrap = { a: h * 100 + m, msg: `🪤 Det där är tiotalstänket! Tiden räknas inte i hundratal — <strong>1 timme = 60 minuter</strong>, inte 100. ${h} × 100 är lockande, men räkna ${h} × 60 istället!` };
        if (m > 0) traps.add(`${h * 60} min`);                          // glömde minuterna
        if (m > 0) traps.add(`${h}${String(m).padStart(2, '0')} min`);  // 2 h 10 → "210 min"
        if (m > 0) trapFeedback[`${h}${String(m).padStart(2, '0')} min`] = `🪤 Man kan inte skriva ihop siffrorna! Timmarna måste räknas om: ${h} × 60 = ${h * 60} minuter först.`;
        traps.add(`${total + 60} min`);
        traps.add(`${Math.max(30, total - 60)} min`);
        traps.delete(ansStr);
        choices = shuffleArray([ansStr, ...shuffleArray([...traps]).slice(0, 3)]);
        hintSteps = [
            `<p>Nyckeln: <strong>1 timme = 60 minuter</strong> — inte 100! Tiden är ingen tiotalssiffra.</p>
             ${segBar(Array.from({ length: h }, (_, i) => ({ t: '60 min', c: '#8b5cf6' })))}`,
            `<p>Räkna: ${h} × 60 = <strong>${h * 60}</strong>${m > 0 ? `, plus ${m} till: ${h * 60} + ${m} = <strong>${total}</strong>` : ''} ➔ <strong>${ansStr}</strong>!</p>`
        ];
        ansLabel = `Rätt! ${srcTxt} är ${total} minuter (${h} × 60${m > 0 ? ` + ${m}` : ''} = ${total})`;
        convParts = [total];
    } else if (type === 'min2hmin') {
        // "90 minuter — hur många timmar och minuter?"
        const total = diff === 'easy' ? randInt(61, 99) : diff === 'medium' ? 60 + randInt(5, 95) : 100 + randInt(5, 150);
        const h = Math.floor(total / 60);
        const m = total % 60;
        ansStr = m === 0 ? `${h} h` : `${h} h ${m} min`;
        qEl.textContent = `${total} minuter — hur många timmar och minuter är det?`;
        svgEl.innerHTML = convVisual(`${total} min`, 'h min');
        // Fällor genereras som (timmar, minuter)-par, normaliseras och filtreras
        // bort om de råkar bli matematiskt rätt — annars kan t.ex. "1 h 60 min" slinka med.
        const traps = new Set();
        const addTrap = (hh, mm) => {
            const normH = hh + Math.floor(mm / 60);
            const normM = mm % 60;
            if (normH * 60 + normM === total || normH <= 0) return;
            traps.add(normM === 0 ? `${normH} h` : `${normH} h ${normM} min`);
        };
        addTrap(h + 1, m);
        addTrap(h - 1, m);
        addTrap(h, m + 10);
        addTrap(h, m - 10);
        addTrap(h, m + 5);
        addTrap(h, m - 5);
        choices = shuffleArray([ansStr, ...shuffleArray([...traps]).slice(0, 3)]);
        hintSteps = [
            `<p>Dela upp i <strong>60-minutersbitar</strong>! Hur många hela timmar ryms i ${total}?</p>
             ${segBar(Array.from({ length: h }, () => ({ t: '60', c: '#8b5cf6' })).concat(m > 0 ? [{ t: `${m} kvar`, c: '#f59e0b' }] : []))}`,
            `<p>${total} − ${h * 60} = <strong>${m}</strong> minuter kvar ➔ <strong>${ansStr}</strong>!</p>`
        ];
        ansLabel = `Rätt! ${total} min = ${h} × 60 + ${m} = ${ansStr}`;
        convParts = [h, m];
    } else if (type === 'min2s') {
        // "Hur många sekunder är 3 minuter?" (hard: även halva minuter)
        const whole = diff === 'easy' ? randInt(2, 4) : diff === 'medium' ? randInt(2, 8) : randInt(2, 8);
        const half = diff === 'hard' && Math.random() < 0.5;
        const total = whole * 60 + (half ? 30 : 0);
        ansStr = `${total} s`;
        const srcTxt = half ? `${whole} min 30 s` : `${whole} min`;
        qEl.textContent = half ? `Hur många sekunder är ${whole} minuter och 30 sekunder?` : `Hur många sekunder är ${whole} minuter?`;
        svgEl.innerHTML = convVisual(srcTxt, 's');
        const traps = new Set();
        traps.add(`${whole * 100 + (half ? 50 : 0)} s`);   // 100-fällan!
        trapFeedback[`${whole * 100 + (half ? 50 : 0)} s`] = `🪤 Tiotalstänket igen! <strong>1 minut = 60 sekunder</strong>, inte 100.`;
        typedTrap = { a: whole * 100 + (half ? 50 : 0), msg: `🪤 Tiotalstänket igen! <strong>1 minut = 60 sekunder</strong>, inte 100.` };
        traps.add(`${total - 60} s`);
        traps.add(`${total + 60} s`);
        traps.add(`${whole * 60} s`);
        traps.delete(ansStr);
        choices = shuffleArray([ansStr, ...shuffleArray([...traps]).slice(0, 3)]);
        hintSteps = [
            `<p>Nyckeln: <strong>1 minut = 60 sekunder</strong> — inte 100!</p>
             ${segBar(Array.from({ length: whole }, () => ({ t: '60 s', c: '#8b5cf6' })).concat(half ? [{ t: '30 s', c: '#f59e0b' }] : []))}`,
            `<p>Räkna: ${whole} × 60 = <strong>${whole * 60}</strong>${half ? ` + 30 = <strong>${total}</strong>` : ''} ➔ <strong>${ansStr}</strong>!</p>`
        ];
        ansLabel = `Rätt! ${srcTxt} är ${total} sekunder`;
        convParts = [total];
    } else {
        // s2min: "130 sekunder — hur många minuter och sekunder?"
        const total = 65 + randInt(0, 175);
        const mins = Math.floor(total / 60);
        const secs = total % 60;
        ansStr = secs === 0 ? `${mins} min` : `${mins} min ${secs} s`;
        qEl.textContent = `${total} sekunder — hur många minuter och sekunder är det?`;
        svgEl.innerHTML = convVisual(`${total} s`, 'min s');
        const traps = new Set();
        // Klassikern: 100-fällan! 130 s → "1 min 30 s" (för 130 − 100 = 30)
        if (total > 100) {
            const hm = Math.floor(total / 100);
            const hs = total % 100;
            traps.add(`${hm} min ${hs} s`);
            trapFeedback[`${hm} min ${hs} s`] = `🪤 Det där är 100-fällan! Sekunder räknas i sextiotal — dela upp i 60-sekundersbitar istället.`;
            typedTrap = { a: hm, b: hs, msg: `🪤 Det där är 100-fällan! Sekunder räknas i sextiotal — dela upp i 60-sekundersbitar istället.` };
        }
        traps.add(`${mins} min ${secs + 10 > 59 ? Math.max(5, secs - 10) : secs + 10} s`);
        traps.add(`${mins + 1} min ${secs} s`);
        if (mins > 1) traps.add(`${mins - 1} min ${secs} s`);
        traps.add(`${mins} min ${Math.max(5, secs - 5)} s`);
        traps.add(`${mins} min ${secs + 20 > 59 ? secs : secs + 20} s`);
        traps.delete(ansStr);
        const uniqueTraps = [...new Set([...traps])];
        choices = shuffleArray([ansStr, ...shuffleArray(uniqueTraps).slice(0, 3)]);
        hintSteps = [
            `<p>Dela upp i <strong>60-sekundersbitar</strong> — kom ihåg: 1 minut = 60 sekunder, inte 100!</p>
             ${segBar(Array.from({ length: mins }, () => ({ t: '60', c: '#8b5cf6' })).concat(secs > 0 ? [{ t: `${secs} kvar`, c: '#f59e0b' }] : []))}`,
            `<p>${total} − ${mins * 60} = <strong>${secs}</strong> sekunder kvar ➔ <strong>${ansStr}</strong>!</p>`
        ];
        ansLabel = `Rätt! ${total} s = ${mins} × 60 + ${secs} = ${ansStr}`;
        convParts = [mins, secs];
    }

    state.currentClock = { mode: 'convert', ansStr, choices, ansLabel, trapFeedback, typedTrap: typeof typedTrap !== 'undefined' ? typedTrap : null, convType: type, convParts: convParts };
    if (state.inputModes.clock === 'type') {
        optEl.classList.add('hidden');
        const typeWrap = document.getElementById('clock-type-wrap');
        typeWrap.classList.remove('hidden');
        const inp = (id, unit) => `<span class="flex items-center gap-1.5">
            <input id="${id}" type="number" inputmode="numeric" placeholder="?" class="w-20 h-14 text-center font-hand font-bold text-2xl border-3 border-violet-300 rounded-2xl focus:outline-none focus:border-violet-500">
            <span class="font-extrabold text-violet-700 text-lg">${unit}</span>
        </span>`;
        const svaraBtn = `<button onclick="checkClockConvertTyped()" class="btn-3d bg-gradient-to-r from-violet-500 to-purple-600 text-white font-display font-bold text-lg px-5 h-14 rounded-2xl">Svara ✨</button>`;
        if (convParts.length === 2) {
            const units = type === 'min2hmin' ? ['h', 'min'] : ['min', 's'];
            typeWrap.innerHTML = inp('clock-typed-a', units[0]) + inp('clock-typed-b', units[1]) + svaraBtn;
        } else {
            const unit = type === 'min2s' ? 's' : 'min';
            typeWrap.innerHTML = inp('clock-typed-a', unit) + svaraBtn;
        }
        const firstInp = document.getElementById('clock-typed-a');
        if (firstInp) firstInp.focus();
    } else {
        optEl.classList.remove('hidden');
        optEl.innerHTML = optButtons(choices);
    }
    setHintSteps('clock', hintSteps);
    moduleHintsData['clock:concept'] = 'Tiden räknas i <strong>sextiotal</strong>, inte tiotal: 1 timme = 60 minuter och 1 minut = 60 sekunder. Det är därför omvandling handlar om att räkna i 60-bitar!';
}

export function checkClockChoice(idx) {
    if (!document.getElementById('clock-next-wrap').classList.contains('hidden')) return;
    const picked = state.currentClock.choices[idx];
    if (picked === state.currentClock.ansStr) {
        if (state.clockTask) {
            taskPartCorrect('clock', state.clockTask, `🎉 ${state.currentClock.ansLabel || `Rätt tid! Klockan är ${picked}`}!`);
        } else {
            addReward(1);
            showFeedback('clock-feedback', true, `🎉 ${state.currentClock.ansLabel || `Rätt tid! Klockan är ${picked}`}!`);
            document.getElementById('clock-next-wrap').classList.remove('hidden');
        }
    } else {
        resetStreak();
        const trapMsg = state.currentClock.trapFeedback && state.currentClock.trapFeedback[picked];
        const generic = state.currentClock.mode === 'convert'
            ? `🤔 Inte riktigt ${picked} – tänk på att 1 timme = 60 minuter och 1 minut = 60 sekunder!`
            : `🤔 Inte riktigt ${picked} – kolla korta röda och långa blå visaren!`;
        showFeedback('clock-feedback', false, trapMsg || generic);
    }
}

export function checkClockConvertTyped() {
    if (!document.getElementById('clock-next-wrap').classList.contains('hidden')) return;
    const cc = state.currentClock;
    if (!cc || cc.mode !== 'convert' || !cc.convParts) return;
    const aEl = document.getElementById('clock-typed-a');
    const bEl = document.getElementById('clock-typed-b');
    if (!aEl) return;
    const a = parseInt(aEl.value, 10);
    const b = bEl ? parseInt(bEl.value, 10) : null;
    if (isNaN(a) || (bEl && isNaN(b))) {
        showFeedback('clock-feedback', false, '✍️ Skriv ett tal i rutan först!');
        return;
    }
    // 100-fällan är numeriskt detekterbar även i skrivläget — namnge den!
    const trap = cc.typedTrap;
    if (trap && trap.a === a && (trap.b === undefined || trap.b === b)) {
        resetStreak();
        showFeedback('clock-feedback', false, trap.msg);
        return;
    }
    const isCompound = cc.convParts.length === 2;
    const correct = isCompound
        ? (a === cc.convParts[0] && b === cc.convParts[1])
        : (a === cc.convParts[0]);
    if (correct) {
        addReward(1);
        showFeedback('clock-feedback', true, `🎉 ${cc.ansLabel}!`);
        document.getElementById('clock-next-wrap').classList.remove('hidden');
        return;
    }
    resetStreak();
    // Sammansatt svar: rätt total men minut/sekund-delen över 60 — nästan!
    if (isCompound) {
        const totalA = a * 60 + b;
        const totalExp = cc.convParts[0] * 60 + cc.convParts[1];
        if (totalA === totalExp && b >= 60) {
            showFeedback('clock-feedback', false, `🤔 Rätt mängd — men ${b} ${cc.convType === 'min2hmin' ? 'minuter' : 'sekunder'} är mer än en hel ${cc.convType === 'min2hmin' ? 'timme' : 'minut'}! Ta ut hela ${cc.convType === 'min2hmin' ? 'timmar' : 'minuter'} så att resten blir under 60.`);
            return;
        }
    }
    const sizeHint = isCompound ? '' : (a > cc.convParts[0] ? ' Ditt svar är för stort.' : ' Ditt svar är för litet.');
    showFeedback('clock-feedback', false, `🤔 Inte riktigt — tänk på att 1 timme = 60 minuter och 1 minut = 60 sekunder!${sizeHint}`);
}

const CLOCK_WORD_MINS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];



// ─── 🖐️ STÄLL KLOCKAN: dra visarna till rätt tid ───────────────────
// Snappar till 5-minuterssteg. Timmen rullar automatiskt när minutvisaren
// passerar 12 — som att skruva på en riktig klockas inställningsknopp.
// Dragstate på modulnivå — closure-variabler överlever inte omrenderingen
// (svg:n byts ut vid varje drag-frame), så draget avbröts direkt förut.
let setDragHand = null; // null | 'min' | 'hour'

function setClockAngleFromEvent(svg, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let deg = Math.atan2(clientY - cy, clientX - cx) * 180 / Math.PI + 90;
    if (deg < 0) deg += 360;
    return { deg, dist: Math.hypot(clientX - cx, clientY - cy), radius: rect.width / 2 };
}

function applySetClockDrag(svg, clientX, clientY) {
    const { deg } = setClockAngleFromEvent(svg, clientX, clientY);
    const s = state.clockSet;
    if (setDragHand === 'hour') {
        const hr = Math.round(deg / 30) % 12;
        s.h = hr === 0 ? 12 : hr;
    } else {
        const mins = (Math.round(deg / 30) * 5) % 60;
        const prevM = s.m;
        if (prevM >= 50 && mins <= 10) s.h = (s.h % 12) + 1;
        else if (prevM <= 10 && mins >= 50) s.h = s.h === 1 ? 12 : s.h - 1;
        s.m = mins;
    }
    const wrap = document.getElementById('clock-svg-container');
    wrap.innerHTML = renderClockSVG(s.h, s.m, 220, false, null, { noSweep: true }).replace('<svg ', '<svg id="set-clock-svg" class="touch-none" style="cursor:grab" ');
    attachSetClockDrag();
}

function attachSetClockDrag() {
    const svg = document.getElementById('set-clock-svg');
    if (!svg) return;
    svg.style.touchAction = 'none';
    svg.onpointerdown = (e) => {
        // Välj visare utifrån var greppet landar: nära timvisarens vinkel (och
        // inne i urtavlan) = timvisaren, annars minutvisaren. Vid överlapp vinner minuten.
        const { deg, dist, radius } = setClockAngleFromEvent(svg, e.clientX, e.clientY);
        const s = state.clockSet;
        const hourDeg = ((s.h % 12) * 30 + s.m * 0.5) % 360;
        const minDeg = (s.m * 6) % 360;
        const angDiff = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
        const nearHour = angDiff(deg, hourDeg) < 22 && dist < radius * 0.62;
        const nearMin = angDiff(deg, minDeg) < 22;
        setDragHand = (nearHour && !nearMin) ? 'hour' : 'min';
        applySetClockDrag(svg, e.clientX, e.clientY);
    };
    window.onpointermove = (e) => { if (setDragHand && state.clockSubMode === 'set') {
        const el = document.getElementById('set-clock-svg');
        if (el) applySetClockDrag(el, e.clientX, e.clientY);
    } };
    window.onpointerup = () => { setDragHand = null; };
}

function generateClockSetQuestion() {
    const isHard = state.difficulty === 'hard';
    const h = randInt(1, 12);
    const mPool = state.difficulty === 'easy' ? [0, 15, 30, 45] : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const m = mPool[randInt(0, mPool.length - 1)];
    const isPM = isHard && Math.random() < 0.5;
    const dispH = isPM ? (h === 12 ? 12 : h + 12) : h;
    const digStr = formatDigitalTime(dispH, m);
    const word = describeTimeInWords(h, m);
    const useWords = Math.random() < 0.5;
    const tod = timeOfDayDefinite(dispH);

    state.clockSet = { h: 12, m: 0 };
    state.currentClock = { mode: 'set', h, m, dispH, digStr, word, ansStr: digStr };

    document.getElementById('clock-mode-badge').textContent = '🖐️ Ställ klockan';
    document.getElementById('clock-question-text').innerHTML = useWords
        ? `Ställ klockan på <strong>"${word.toLowerCase()}"</strong>${isPM ? ` (${tod})` : ''}!`
        : `Ställ in klockan på <strong>${digStr}</strong>!`;
    const wrap = document.getElementById('clock-svg-container');
    wrap.innerHTML = renderClockSVG(12, 0, 220, false, null, { noSweep: true }).replace('<svg ', '<svg id="set-clock-svg" class="touch-none" style="cursor:grab" ');
    attachSetClockDrag();

    document.getElementById('clock-options').innerHTML = `
        <div style="grid-column: 1 / -1">
            <button onclick="checkClockSet()" class="btn-3d bg-gradient-to-r from-emerald-500 to-green-600 text-white font-display font-bold text-xl px-10 py-4 rounded-2xl">✓ Klar!</button>
            <p class="text-xs font-extrabold text-slate-500 mt-2">Dra visarna direkt — timvisaren greppar du nära mitten!</p>
        </div>`;
    const legendEl = document.getElementById('clock-hands-legend');
    if (legendEl) legendEl.classList.remove('hidden');

    setHintSteps('clock', [
        `<p>Dra minutvisaren <strong>medurs</strong> tills den pekar på <strong>${m} minuter</strong>${m % 15 === 0 ? ` (${m === 0 ? 'rakt upp' : m === 15 ? 'rakt åt höger' : m === 30 ? 'rakt ner' : 'rakt åt vänster'})` : ''}.</p>`,
        `<p>Timvisaren ska stå vid <strong>${h}</strong>${isPM ? ` — ${digStr} är på ${tod}, alltså ${dispH} − 12 = <strong>${h}</strong> på urtavlan` : ''}. Du kan också greppa timvisaren direkt nära mitten!</p>`
    ]);
    const hl = document.getElementById('clock-hint-label');
    if (hl) hl.textContent = 'Visa hur man ställer klockan';
}

export function checkClockSet() {
    if (!document.getElementById('clock-next-wrap').classList.contains('hidden')) return;
    const cc = state.currentClock;
    if (!cc || cc.mode !== 'set') return;
    const s = state.clockSet;
    const hourOk = (s.h % 12) === (cc.h % 12);
    const minOk = s.m === cc.m;
    if (hourOk && minOk) {
        addReward(1);
        const tod = timeOfDayDefinite(cc.dispH);
        showFeedback('clock-feedback', true, `🎉 Rätt! Klockan är ${cc.digStr} på ${tod} — "${cc.word}"!`);
        document.getElementById('clock-next-wrap').classList.remove('hidden');
    } else {
        resetStreak();
        const what = !minOk && !hourOk ? 'Både timme och minut behöver justeras'
            : !minOk ? `Minutvisaren är fel — den ska peka på ${cc.m} minuter`
            : `Timmen är fel — den ska vara ${cc.h} (nu ${s.h})`;
        showFeedback('clock-feedback', false, `🤔 Nästan! ${what}.`);
    }
}

// ─── 🔗 KOPPLA IHOP: analogt = digitalt = uttryck ───────────────────
// En representation ges; eleven plockar rätt i de två andra raderna.
// Auto-validering när båda raderna har val — treenigheten är poängen.
function generateClockTriQuestion() {
    const isHard = state.difficulty === 'hard';
    const h = randInt(1, 12);
    const mPool = state.difficulty === 'easy' ? [0, 15, 30, 45] : CLOCK_WORD_MINS;
    const m = mPool[randInt(0, mPool.length - 1)];
    const isPM = isHard && Math.random() < 0.5;
    const dispH = isPM ? (h === 12 ? 12 : h + 12) : h;
    const digStr = formatDigitalTime(dispH, m);
    const word = describeTimeInWords(h, m);
    const tod = timeOfDayDefinite(dispH);
    const given = ['analog', 'digital', 'words'][randInt(0, 2)];

    const perts = shuffleArray(clockPerturbations(h, m));
    const digOptions = [digStr];
    const wordOptions = [word];
    const clockOptions = [{ h, m }];
    const seenDig = new Set([digStr]), seenWord = new Set([word]);
    for (const p of perts) {
        if (digOptions.length < 4) {
            const d = formatDigitalTime(isPM ? (p.h === 12 ? 12 : p.h + 12) : p.h, p.m);
            if (!seenDig.has(d)) { seenDig.add(d); digOptions.push(d); }
        }
        if (wordOptions.length < 4) {
            const w = describeTimeInWords(p.h, p.m);
            if (!seenWord.has(w)) { seenWord.add(w); wordOptions.push(w); }
        }
        if (clockOptions.length < 4) clockOptions.push({ h: p.h, m: p.m });
    }
    const rows = [];
    if (given !== 'digital') rows.push({ kind: 'digital', label: '🖥️ Välj digital tid', options: shuffleArray(digOptions), correct: digStr });
    if (given !== 'words') rows.push({ kind: 'words', label: '💬 Välj uttrycket', options: shuffleArray(wordOptions), correct: word });
    if (given !== 'analog') rows.push({ kind: 'analog', label: '🕒 Välj klockan', options: shuffleArray(clockOptions), correct: `${h}:${m}` });

    state.clockTriPicks = {};
    state.currentClock = { mode: 'tri', h, m, dispH, digStr, word, given, rows, ansStr: digStr };

    document.getElementById('clock-mode-badge').textContent = '🔗 Koppla ihop';
    document.getElementById('clock-question-text').innerHTML = `Vad hör ihop med det här${isPM ? ` — det är på ${tod}` : ''}?`;
    const svgEl = document.getElementById('clock-svg-container');
    if (given === 'analog') {
        svgEl.innerHTML = renderClockSVG(h, m, 185, false, null, { allMinCounts: state.clockShowMinutes });
    } else if (given === 'digital') {
        svgEl.innerHTML = `<div class="digital-lcd text-4xl sm:text-5xl bg-slate-900 border-3 border-slate-700 rounded-3xl px-7 py-5 inline-block shadow-inner">${digStr}</div>`;
    } else {
        svgEl.innerHTML = `<div class="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-wide bg-violet-50 border-3 border-violet-300 rounded-3xl px-7 py-5 inline-block">"${word}"</div>`;
    }
    renderClockTriRows();
    const legendEl = document.getElementById('clock-hands-legend');
    if (legendEl) legendEl.classList.toggle('hidden', given !== 'analog');

    setHintSteps('clock', [
        `<p>Titta på det som är givet och översätt till de andra språken: visare → siffror → ord. Alla tre berättar <strong>samma tid</strong>!</p>`,
        `<p>Klockan är <strong>${digStr}</strong> = <strong>"${word}"</strong>. ${m >= 30 ? 'Kom ihåg: efter halv räknar vi minuter som återstår — "i" nästa timme!' : 'Före halv räknar vi minuter som gått — "över"!'}</p>`
    ]);
    const hl = document.getElementById('clock-hint-label');
    if (hl) hl.textContent = 'Visa hur man kopplar';
}

function renderClockTriRows() {
    const cc = state.currentClock;
    const optEl = document.getElementById('clock-options');
    optEl.innerHTML = `<div style="grid-column: 1 / -1" class="space-y-4">` + cc.rows.map(row => {
        const picked = state.clockTriPicks[row.kind];
        const btns = row.options.map((opt, i) => {
            const isPicked = picked === i;
            const base = 'btn-3d border-3 rounded-2xl font-display font-bold ';
            const selCls = isPicked ? 'bg-violet-600 text-white border-violet-700 ' : 'bg-white hover:bg-violet-50 border-violet-300 text-slate-900 ';
            if (row.kind === 'analog') {
                return `<button onclick="pickClockTri('${row.kind}', ${i})" class="${base}${selCls} py-2 px-2 flex justify-center">${renderClockSVG(opt.h, opt.m, 88)}</button>`;
            }
            const txt = row.kind === 'digital' ? opt : `"${opt}"`;
            return `<button onclick="pickClockTri('${row.kind}', ${i})" class="${base}${selCls} py-3 px-2 text-lg">${txt}</button>`;
        }).join('');
        return `<div><div class="text-xs font-extrabold text-slate-500 mb-1.5">${row.label}</div>
            <div class="flex flex-wrap justify-center gap-2">${btns}</div></div>`;
    }).join('') + `</div>`;
}

export function pickClockTri(kind, idx) {
    if (!document.getElementById('clock-next-wrap').classList.contains('hidden')) return;
    const cc = state.currentClock;
    if (!cc || cc.mode !== 'tri') return;
    playSound('click');
    state.clockTriPicks[kind] = idx;
    renderClockTriRows();
    const allPicked = cc.rows.every(r => state.clockTriPicks[r.kind] !== undefined);
    if (!allPicked) return;
    const wrong = cc.rows.filter(r => {
        const opt = r.options[state.clockTriPicks[r.kind]];
        return r.kind === 'analog' ? `${opt.h}:${opt.m}` !== r.correct : opt !== r.correct;
    });
    if (wrong.length === 0) {
        addReward(1);
        showFeedback('clock-feedback', true, `🎉 Alla tre hör ihop! ${cc.digStr} = "${cc.word}" — samma tid på tre språk!`);
        document.getElementById('clock-next-wrap').classList.remove('hidden');
    } else {
        resetStreak();
        wrong.forEach(r => delete state.clockTriPicks[r.kind]);
        const names = { digital: 'den digitala tiden', words: 'uttrycket', analog: 'klockan' };
        showFeedback('clock-feedback', false, `🤔 Nästan! Kolla ${names[wrong[0].kind]} en gång till — det valet rensades.`);
        renderClockTriRows();
    }
}

// Svensk dygnsindelning: natt 22–05, morgon 06–08, förmiddag 09–11,
// middag 12, eftermiddag 13–17, kväll 18–21. Bestämd form för frågetexter.
function timeOfDayDefinite(h24) {
    if (h24 >= 6 && h24 < 9) return 'morgonen';
    if (h24 >= 9 && h24 < 12) return 'förmiddagen';
    if (h24 >= 12 && h24 < 13) return 'middagen';
    if (h24 >= 13 && h24 < 18) return 'eftermiddagen';
    if (h24 >= 18 && h24 < 22) return 'kvällen';
    return 'natten';
}
function timeOfDayName(h24) {
    const d = timeOfDayDefinite(h24);
    return d.charAt(0).toUpperCase() + d.slice(1, -2); // Natt/Morgon/Förmiddag/… utan -en
}

export function describeTimeInWords(h, m) {
    const names = ['tolv', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv'];
    const curName = names[h % 12 || 12];
    const nextName = names[(h % 12) + 1];
    const byMinute = {
        0: `Klockan ${curName}`,
        5: `Fem över ${curName}`,
        10: `Tio över ${curName}`,
        15: `Kvart över ${curName}`,
        20: `Tjugo över ${curName}`,
        25: `Fem i halv ${nextName}`,
        30: `Halv ${nextName}`,
        35: `Fem över halv ${nextName}`,
        40: `Tjugo i ${nextName}`,
        45: `Kvart i ${nextName}`,
        50: `Tio i ${nextName}`,
        55: `Fem i ${nextName}`,
    };
    if (byMinute[m]) return byMinute[m];
    if (m < 30) return `${m} minuter över ${curName}`;
    return `${60 - m} minuter i ${nextName}`;
}

export function renderSandboxClock() {
    const wrap = document.getElementById('sandbox-clock-wrap');
    if (!wrap) return;
    const ghost = state.sandboxMeasure ? { h: state.sandboxMeasure.ghostH, m: state.sandboxMeasure.ghostM } : null;
    wrap.innerHTML = renderClockSVG(state.sandboxHours, state.sandboxMinutes, 230, true, null, { ghost });

    const displayH = state.sandboxIsPM
        ? (state.sandboxHours === 12 ? 12 : state.sandboxHours + 12)
        : (state.sandboxHours === 12 ? 0 : state.sandboxHours);
    document.getElementById('sandbox-digital-display').textContent = formatDigitalTime(displayH, state.sandboxMinutes);
    document.getElementById('sandbox-words-display').textContent = describeTimeInWords(state.sandboxHours, state.sandboxMinutes);

    updateSandboxMeasurePanel(displayH);
    attachSandboxDrag();
}

// ---------- Tidmätning: spökvisare + förfluten tid ----------
// Eleven fryser starttiden som spökvisare och drar sen visarna framåt
// (eller bakåt) — panelen visar hur lång tid som gått. Förfluten tid
// ackumuleras ur varje liten visarrörelse, så flera varv runt urtavlan
// räknas rätt.

export function toggleSandboxMeasure() {
    playSound('click');
    if (state.sandboxMeasure) {
        state.sandboxMeasure = null;
    } else {
        state.sandboxMeasure = { ghostH: state.sandboxHours, ghostM: state.sandboxMinutes, elapsed: 0 };
    }
    renderSandboxClock();
}

function verbalizeElapsed(totalMin) {
    const sign = totalMin < 0 ? '−' : '+';
    const abs = Math.abs(totalMin);
    const h = Math.floor(abs / 60), m = abs % 60;
    if (h === 0) return `${sign}${m} min`;
    if (m === 0) return `${sign}${h} tim`;
    return `${sign}${h} tim ${m} min`;
}

function verbalizeElapsedLong(totalMin) {
    const abs = Math.abs(totalMin);
    const h = Math.floor(abs / 60), m = abs % 60;
    const parts = [];
    if (h > 0) parts.push(h === 1 ? '1 timme' : `${h} timmar`);
    if (m > 0) parts.push(m === 1 ? '1 minut' : `${m} minuter`);
    const text = parts.length ? parts.join(' och ') : '0 minuter';
    return totalMin < 0 ? `${text} bakåt i tiden` : (totalMin > 0 ? `${text} har gått` : 'ingen tid alls än — dra visarna!');
}

function updateSandboxMeasurePanel(displayH) {
    const btn = document.getElementById('sandbox-measure-btn');
    const panel = document.getElementById('sandbox-measure-panel');
    if (!btn || !panel) return;
    const meas = state.sandboxMeasure;
    if (!meas) {
        btn.innerHTML = '📏 Börja mäta tid härifrån';
        btn.classList.remove('from-rose-500', 'to-rose-600');
        panel.classList.add('hidden');
        return;
    }
    btn.innerHTML = '✖️ Avsluta mätningen';
    panel.classList.remove('hidden');
    const ghostDispH = state.sandboxIsPM
        ? (meas.ghostH === 12 ? 12 : meas.ghostH + 12)
        : (meas.ghostH === 12 ? 0 : meas.ghostH);
    document.getElementById('sandbox-measure-start').textContent = formatDigitalTime(ghostDispH, meas.ghostM);
    document.getElementById('sandbox-measure-now').textContent = formatDigitalTime(displayH, state.sandboxMinutes);
    document.getElementById('sandbox-measure-elapsed').textContent = verbalizeElapsed(meas.elapsed);
    document.getElementById('sandbox-measure-verbal').textContent = verbalizeElapsedLong(meas.elapsed);
}

// Ackumulerar förfluten tid ur en visarrörelse. Diffen räknas i
// tolvtimmarscykeln med minsta möjliga steg — små drag ackumuleras
// korrekt även över flera varv.
function sbTrackChange(prevH, prevM) {
    if (!state.sandboxMeasure) return;
    const prev = (prevH % 12) * 60 + prevM;
    const cur = (state.sandboxHours % 12) * 60 + state.sandboxMinutes;
    let diff = cur - prev;
    if (diff > 360) diff -= 720;
    if (diff < -360) diff += 720;
    state.sandboxMeasure.elapsed += diff;
}

// Övningsklockans dragning. Dragläget måste ligga på modulnivå —
// klockan renderas om vid varje rörelse, och en lokal variabel dör
// direkt (det var buggen som gjorde att draget avbröts genast).
let sandboxDragHand = null; // null | 'min' | 'hour'

function sandboxAngleFromEvent(svg, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    let deg = Math.atan2(clientY - cy, clientX - cx) * 180 / Math.PI + 90;
    if (deg < 0) deg += 360;
    return { deg, dist: Math.hypot(clientX - cx, clientY - cy), radius: rect.width / 2 };
}

function applySandboxDrag(clientX, clientY) {
    const svg = document.getElementById('sandbox-clock-svg');
    if (!svg) return;
    const prevH = state.sandboxHours, prevM = state.sandboxMinutes;
    const { deg } = sandboxAngleFromEvent(svg, clientX, clientY);
    if (sandboxDragHand === 'hour') {
        // timvisaren dras i 5-minuterssteg — minutvisaren följer i
        // proportion, precis som en riktig klocka. Snäppet gör grov-
        // justeringen förlåtande; finjusteringen sker på minutvisaren.
        const total = (Math.round((deg / 360) * 720 / 5) * 5) % 720; // minuter sen 12:00
        const hr = Math.floor(total / 60);
        state.sandboxHours = hr === 0 ? 12 : hr;
        state.sandboxMinutes = total % 60;
    } else {
        // minutvisaren: en-minutersprecision — mjukt, ingen 5-minuterssnäpp
        const mins = Math.round(deg / 6) % 60;
        const prevM = state.sandboxMinutes;
        if (prevM >= 45 && mins <= 15) state.sandboxHours = (state.sandboxHours % 12) + 1;
        else if (prevM <= 15 && mins >= 45) state.sandboxHours = state.sandboxHours === 1 ? 12 : state.sandboxHours - 1;
        state.sandboxMinutes = mins;
    }
    sbTrackChange(prevH, prevM);
    renderSandboxClock();
}

function attachSandboxDrag() {
    const svg = document.getElementById('sandbox-clock-svg');
    if (!svg) return;
    svg.style.touchAction = 'none';
    svg.style.cursor = 'grab';
    svg.onpointerdown = (e) => {
        // välj visare efter var greppet landar — samma logik som i
        // "Ställ klockan": nära timvisaren + innanför dess längd = timmen
        const { deg, dist, radius } = sandboxAngleFromEvent(svg, e.clientX, e.clientY);
        const hourDeg = ((state.sandboxHours % 12) * 30 + state.sandboxMinutes * 0.5) % 360;
        const minDeg = (state.sandboxMinutes * 6) % 360;
        const angDiff = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
        const nearHour = angDiff(deg, hourDeg) < 22 && dist < radius * 0.62;
        const nearMin = angDiff(deg, minDeg) < 22;
        sandboxDragHand = (nearHour && !nearMin) ? 'hour' : 'min';
        applySandboxDrag(e.clientX, e.clientY);
    };
    window.onpointermove = (e) => {
        if (sandboxDragHand && state.clockSubMode === 'sandbox') applySandboxDrag(e.clientX, e.clientY);
    };
    window.onpointerup = () => { sandboxDragHand = null; };
}

export function setSandboxPM(isPM) {
    playSound('click');
    state.sandboxIsPM = isPM;
    document.getElementById('sandbox-ampm-am').className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold ' + (!isPM ? 'bg-violet-600 text-white' : 'bg-slate-700 text-slate-300');
    document.getElementById('sandbox-ampm-pm').className = 'px-2.5 py-1 rounded-lg text-xs font-extrabold ' + (isPM ? 'bg-violet-600 text-white' : 'bg-slate-700 text-slate-300');
    renderSandboxClock();
}

export function adjustSandboxMinutes(delta) {
    playSound('click');
    let total = (state.sandboxHours % 12) * 60 + state.sandboxMinutes + delta;
    total = (total + 720) % 720;
    const nh = Math.floor(total / 60);
    const prevH2 = state.sandboxHours, prevM2 = state.sandboxMinutes;
    state.sandboxHours = nh === 0 ? 12 : nh;
    state.sandboxMinutes = total % 60;
    sbTrackChange(prevH2, prevM2);
    renderSandboxClock();
}

export function startSandboxChallenge() {
    playSound('click');
    const th = randInt(1, 12);
    const tm = CLOCK_WORD_MINS[randInt(0, CLOCK_WORD_MINS.length - 1)];
    const pm = Math.random() < 0.5;
    const dispH = pm ? (th === 12 ? 12 : th + 12) : (th === 12 ? 0 : th);
    const useWords = Math.random() < 0.5;
    state.sandboxTarget = { h: th, m: tm, pm, dispStr: formatDigitalTime(dispH, tm), useWords };
    const label = useWords ? describeTimeInWords(th, tm) : state.sandboxTarget.dispStr;
    document.getElementById('sandbox-target-banner').classList.remove('hidden');
    document.getElementById('sandbox-feedback').classList.add('hidden');
    document.getElementById('sandbox-target-text').textContent = `Ställ klockan på: ${label}`;
}

export function checkSandboxTarget() {
    if (!state.sandboxTarget) return;
    const tgt = state.sandboxTarget;
    const displayH = state.sandboxIsPM
        ? (state.sandboxHours === 12 ? 12 : state.sandboxHours + 12)
        : (state.sandboxHours === 12 ? 0 : state.sandboxHours);
    const curStr = formatDigitalTime(displayH, state.sandboxMinutes);
    // verbalt mål ("fem över halv två") = både FM och EM godkänt,
    // digitalt mål ("13:35") = exakt dygnshalva krävs
    const ok = tgt.useWords
        ? (state.sandboxHours === tgt.h && state.sandboxMinutes === tgt.m)
        : (curStr === tgt.dispStr);
    if (ok) {
        addReward(2);
        showFeedback('sandbox-feedback', true, `🎉 Mitt i prick! Klockan visar ${curStr}!`);
    } else {
        resetStreak();
        // skräddarsydd ledtråd: stämmer tim+minut i tolvtimmarsvisningen
        // men inte dygnshalvan är det just FM/EM som fattas
        const rightTimeWrongHalf = !tgt.useWords
            && state.sandboxHours === tgt.h && state.sandboxMinutes === tgt.m;
        const hint = rightTimeWrongHalf
            ? 'visarna står rätt — men kolla FM/EM-knappen!'
            : (tgt.useWords ? 'titta på visarnas läge!' : 'glöm inte FM/EM-knappen!');
        showFeedback('sandbox-feedback', false, `🤔 Klockan visar ${curStr} just nu — ${hint} Prova igen!`);
    }
}

// "Visa mig": visarna sveper fram och lyfts fram var för sig med
// befintliga clock-hand-animationen och focus-dimningen.
export function buildClockDemoSteps() {
    if (state.clockSubMode === 'digital') return buildClockDigitalDemo();
    if (state.clockSubMode === 'convert') return buildClockConvertDemo();
    if (state.clockSubMode === 'words') return buildClockWordsDemo();
    return buildClockAnalogDemo();
}

// 🖥️ Digital ↔ analog: siffrorna FÖRE kolonet är timvisaren, siffrorna
// EFTER är minutvisaren. Färgkodningen matchar visarna (ros=tim, blå=min).
function buildClockDigitalDemo() {
    const h = 4, m = 15;
    const clock = (focus, opts = {}) => renderClockSVG(h, m, 190, false, focus, opts);
    const still = { noSweep: true };
    // LCD-siffra grupperad: tim-del i ros, min-del i blå – samma färger som visarna
    const lcd = (hh, mm, hiH = false, hiM = false, dimRest = false) => {
        const hCls = hiH ? 'demo-hl-h' : (dimRest && hiM ? 'demo-dim' : '');
        const mCls = hiM ? 'demo-hl-m' : (dimRest && hiH ? 'demo-dim' : '');
        return `<div class="digital-lcd text-3xl sm:text-4xl bg-slate-900 border-3 border-slate-700 rounded-2xl px-5 py-4 inline-block shadow-inner"><span class="${hCls}">${String(hh).padStart(2, '0')}</span><span class="demo-dim">:</span><span class="${mCls}">${String(mm).padStart(2, '0')}</span></div>`;
    };
    const duo = (clockHtml, lcdHtml) => `
        <div class="flex items-center justify-center gap-4 sm:gap-6 flex-wrap">
            <div>${clockHtml}</div>
            <div>${lcdHtml}</div>
        </div>`;
    return { steps: [
        { text: `<p>Samma tid kan visas på <strong>två sätt</strong>! Med visare på den analoga klockan – och med siffror på den <strong>digitala</strong>. De berättar exakt samma sak!</p>`,
          html: duo(clock(null), lcd(h, m)) },
        { text: `<p>Siffrorna <strong>före kolonet</strong> är <span class="text-rose-600 font-bold">timmarna</span> <span class="demo-tag" style="background:#ffe4e6;color:#be123c">04 = timmar</span> – samma sak som den <span class="text-rose-600 font-bold">korta visaren</span>! Den har passerat 4.</p>`,
          html: duo(clock('hour', { ...still, handLabels: true }), lcd(h, m, true, false, true)) },
        { text: `<p>Siffrorna <strong>efter kolonet</strong> är <span class="text-sky-600 font-bold">minuterna</span> <span class="demo-tag" style="background:#e0f2fe;color:#075985">15 = minuter</span> – den <span class="text-sky-600 font-bold">långa visaren</span>! Räkna märkena: 5, 10, <strong>15</strong>.</p>`,
          html: duo(clock('min', { ...still, handLabels: true, minCounts: true }), lcd(h, m, false, true, true)) },
        { text: `<p>Se upp med nollan! <strong>Fem</strong> minuter över skrivs <strong>05</strong> – med en nolla framför. Minuterna har alltid <strong>två siffror</strong> på den digitala klockan.</p>`,
          warn: true,
          html: duo(
              renderClockSVG(9, 5, 190, false, null, { ...still }),
              `<div class="digital-lcd text-3xl sm:text-4xl bg-slate-900 border-3 border-slate-700 rounded-2xl px-5 py-4 inline-block shadow-inner"><span class="demo-dim">09:</span><span class="demo-hl-zero">0</span><span class="demo-hl-m">5</span></div>`) },
        { text: `<p><strong>Din tur!</strong> Vilken digital tid visar klockan?</p>`,
          html: `<div class="flex justify-center">${renderClockSVG(8, 45, 190, false, null, { ...still })}</div>`,
          guess: { options: [
              { label: '09:45', ok: false },
              { label: '08:45', ok: true },
              { label: '08:54', ok: false },
          ] },
          doneText: `08:45! Timvisaren har inte hunnit fram till 9 än – den är på väg men fortfarande i timme 8. Kolla alltid var den korta visaren har PASSERAT! 🎉` },
    ] };
}

// 🔁 Tidsomvandling: det centrala är VARFÖR det är 60 — minutvisarens
// hela varv. Sedan byggs omvandlingen upp med 60-bitars segment.
function buildClockConvertDemo() {
    const still = { noSweep: true };
    // Klocka vid 12:00 där minutmärkena tänds ett i taget runt hela tavlan
    // (minutes=60 gör att alla märken 5..60 räknas upp medan visarna står på 12)
    const fullLap = `<div class="flex justify-center">${renderClockSVG(11, 60, 200, false, null, { ...still, minCounts: true })}</div>`;
    // Segmentbit som flyger in – byggstenen i alla omvandlingar
    const seg = (label, color, delay, extraCls = '') =>
        `<div class="demo-fly-down px-4 py-2.5 rounded-xl text-sm font-extrabold text-white ${extraCls}" style="background:${color};animation-delay:${delay}s">${label}</div>`;
    const bar = (parts) => `<div class="flex justify-center items-end gap-1.5 my-3 flex-wrap">${parts}</div>`;
    const popEq = (txt, delay) => `<div class="demo-pop font-display font-extrabold text-xl sm:text-2xl text-violet-800 mt-2" style="animation-delay:${delay}s">${txt}</div>`;
    return { steps: [
        { text: `<p>Hur många minuter är en timme? <strong>Följ minutvisaren ett helt varv</strong> och räkna märkena när de tänds: 5, 10, 15 … ända runt!</p>`,
          html: fullLap },
        { text: `<p>Ett helt varv = <strong>60 minuter</strong> – och då har det gått exakt <strong>1 timme</strong>! Tiden räknas alltså i <strong>sextiotal</strong>, inte i tiotal som våra vanliga siffror.</p>`,
          html: bar(
              seg('60 min', '#8b5cf6', 0.1) +
              `<div class="demo-pop text-2xl font-extrabold text-violet-400 px-1" style="animation-delay:0.5s">=</div>` +
              seg('1 timme', '#e11d48', 0.7)) +
              popEq('1 h = 60 min — kom ihåg den!', 1.1) },
        { text: `<p>Många råkar tänka "1 timme = 100 minuter" för att vi är vana vid hundratal. Men tiden är ingen tiotalssiffra – <strong>klockan tickar i 60-bitar</strong>!</p>`,
          warn: true,
          html: `
            <div class="flex flex-col items-center gap-3 my-2">
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white line-through opacity-60" style="background:#94a3b8;animation-delay:0.2s">1 h = 100 min?</div>
                <div class="demo-pop text-2xl" style="animation-delay:0.6s">❌</div>
              </div>
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white" style="background:#16a34a;animation-delay:0.9s">1 h = 60 min!</div>
                <div class="demo-pop text-2xl" style="animation-delay:1.2s">✅</div>
              </div>
            </div>` },
        { text: `<p>Titta hur omvandlingen byggs: <strong>2 timmar och 10 minuter</strong> – varje timme blir en 60-bit, sen kommer minuterna som en egen bit:</p>`,
          html: bar(
              seg('1 h = 60', '#8b5cf6', 0.2) +
              seg('1 h = 60', '#8b5cf6', 0.9) +
              seg('10 min', '#f59e0b', 1.6)) +
              popEq('60 + 60 + 10 = <strong>130 minuter</strong>!', 2.3) },
        { text: `<p>Samma 60 gäller för sekunder! <strong>1 minut = 60 sekunder.</strong> Tre minuter blir tre 60-bitar:</p>`,
          html: bar(
              seg('1 min = 60 s', '#0ea5e9', 0.2) +
              seg('1 min = 60 s', '#0ea5e9', 0.8) +
              seg('1 min = 60 s', '#0ea5e9', 1.4)) +
              popEq('60 + 60 + 60 = <strong>180 sekunder</strong>!', 2.0) },
        { text: `<p><strong>Din tur!</strong> Hur många minuter är 3 timmar?</p>`,
          html: `<div class="flex justify-center items-center gap-3 sm:gap-4 flex-wrap">
              <div class="font-display font-extrabold text-2xl sm:text-3xl text-white bg-violet-500 rounded-2xl px-5 py-3 shadow">3 h</div>
              <div class="text-3xl text-violet-400 font-extrabold">➔</div>
              <div class="font-display font-extrabold text-2xl sm:text-3xl text-violet-700 bg-violet-100 border-2 border-dashed border-violet-400 rounded-2xl px-5 py-3">? min</div>
          </div>`,
          guess: { options: [
              { label: '300 min', ok: false },
              { label: '180 min', ok: true },
              { label: '63 min', ok: false },
          ] },
          doneText: `180 minuter! 3 × 60 = 180 – inte 300, för tiden räknas i sextiotal. Du har knäckt 100-fällan! 🎉` },
    ] };
}

function buildClockAnalogDemo() {
    const h = 4, m = 15;
    const clock = (focus, opts = {}) => `<div class="flex justify-center">${renderClockSVG(h, m, 215, false, focus, opts)}</div>`;
    // Visarna sveper bara fram i första steget – sen står de kvar mellan
    // stegen, annars ser det ut som att klockan startar om varje gång.
    const still = { noSweep: true };
    return { steps: [
        { text: `<p>En klocka har <strong>två visare</strong>! Den <span class="text-rose-600 font-bold">korta</span> visar <strong>timmar</strong> och den <span class="text-sky-600 font-bold">långa</span> visar <strong>minuter</strong>.</p>`,
          html: clock(null) },
        { text: `<p>Titta på den <span class="text-rose-600 font-bold">korta timvisaren</span> <span class="demo-tag" style="background:#ffe4e6;color:#be123c">timmar</span>: den har passerat <strong>${h}</strong> – det är ${h} i timmen!</p>`,
          html: clock('hour', { ...still, handLabels: true }) },
        { text: `<p>Nu den <span class="text-sky-600 font-bold">långa minutvisaren</span> <span class="demo-tag" style="background:#e0f2fe;color:#075985">minuter</span>: varje siffra betyder <strong>5 minuter</strong>. Räkna märkena: 5, 10, <strong>${m}</strong> – det är <strong>en kvart</strong>!</p>`,
          html: clock('min', { ...still, handLabels: true, minCounts: true }) },
        { text: `<p>Många blandar ihop visarna! Den <span class="text-rose-600 font-bold">korta</span> är timmar och den <span class="text-sky-600 font-bold">långa</span> är minuter – inte tvärtom!</p>`,
          warn: true,
          html: clock(null, { ...still }) },
        { text: `<p><strong>Din tur!</strong> Vad visar klockan?</p>`,
          html: clock(null, { ...still }),
          guess: { options: [
              { label: 'Kvart i fyra', ok: false },
              { label: 'Kvart över fyra', ok: true },
              { label: 'Halv fyra', ok: false },
          ] },
          doneText: `${describeTimeInWords(h, m)} – digitalt ${formatDigitalTime(h, m)}! 🎉` },
    ] };
}


// 💬 "Så säger man tiden": den verbala klockan steg för steg.
// Struktur: hela → över-familjen (nerför höger sida) → kvart-specialen →
// HALV-fällan (svenskans klassiker!) → i-familjen (uppför vänster sida) →
// översiktskartan → två din-tur-gissningar inklusive halv-fällan.
function buildClockWordsDemo() {
    const still = { noSweep: true };
    const clk = (h, m, opts = {}) => `<div class="flex justify-center">${renderClockSVG(h, m, 185, false, null, { ...still, ...opts })}</div>`;
    const exprTag = (txt, color = '#7c3aed') => `<div class="demo-pop text-center mt-2"><span class="demo-tag" style="background:#ede9fe;color:${color};font-size:20px;padding:8px 18px">"${txt}"</span></div>`;
    const row = (items) => `<div class="flex justify-center gap-3 sm:gap-4 flex-wrap">${items}</div>`;
    const mini = (h, m, label, highlight = false) => `
        <div class="text-center ${highlight ? 'demo-warn-ring' : ''}">
            ${renderClockSVG(h, m, 96, false, null, { noSweep: true })}
            <div class="text-xs font-extrabold ${highlight ? 'text-amber-700' : 'text-violet-800'} mt-1">${label}</div>
        </div>`;
    return { steps: [
        { text: `<p>När minutvisaren pekar <strong>rakt upp på 12</strong> är det en hel timme — då säger man bara <strong>"klockan tre"</strong> (eller "prick tre"!). Inget över, inget i — bara timmen.</p>`,
          html: clk(3, 0) + exprTag('Klockan tre') },
        { text: `<p>När minutvisaren börjar klättra <strong>nerför höger sida</strong> har minuter <strong>passerat</strong> timmen — då säger man <strong>"över"</strong>! Räkna minuterna som gått: fem över, tio över, tjugo över tre.</p>`,
          html: row([mini(3, 5, '"Fem över tre"'), mini(3, 10, '"Tio över tre"'), mini(3, 20, '"Tjugo över tre"')]) },
        { text: `<p>En tid förtjänar ett eget namn: när visaren nått <strong>en fjärdedel av varvet</strong> — 15 minuter — säger man inte "femton över" utan <strong>"kvart över"</strong>! Kvart betyder just en fjärdedel. ⚽ Som en kvartslek i fotboll!</p>`,
          html: clk(3, 15) + exprTag('Kvart över tre') },
        { text: `<p><strong>Här är svenskans klurigaste fälla!</strong> När visaren pekar rakt ner på 6 är vi <strong>halvvägs mot nästa timme</strong>. "Halv tre" betyder INTE 3:30 — det är <strong>2:30</strong>! Halvvägs <em>mot</em> tre, inte halvvägs <em>efter</em> tre. Tänk: timmen tre är inte fylld än — den är bara halffylld!</p>`,
          warn: true,
          html: clk(2, 30) + exprTag('"Halv tre" = 2:30 — halvvägs MOT tre!', '#b45309') },
        { text: `<p>Efter halv klättrar visaren <strong>uppför vänster sida</strong> — och då räknar vi minuterna som <strong>återstår</strong> till nästa timme! "Tjugo i tre" betyder: 20 minuter kvar till klockan tre. "Kvart i", "tio i", "fem i" — ju närmare toppen, desto mindre kvar!</p>`,
          html: row([mini(2, 40, '"Tjugo i tre"'), mini(2, 45, '"Kvart i tre"'), mini(2, 50, '"Tio i tre"')]) },
        { text: `<p><strong>Hela kartan!</strong> Höger sida: minuter som gått — "över". Rakt ner: "halv" mot NÄSTA timme. Vänster sida: minuter kvar — "i". Träna in riktningen så faller uttrycken på plats av sig själva!</p>`,
          html: row([
              mini(3, 0, 'Klockan tre'),
              mini(3, 10, 'Tio över tre'),
              mini(3, 15, 'Kvart över tre'),
              mini(2, 30, '⚠️ Halv tre = 2:30', true),
              mini(2, 45, 'Kvart i tre'),
              mini(2, 55, 'Fem i tre'),
          ]) },
        { text: `<p><strong>Din tur!</strong> Vilken tid är <strong>"kvart över två"</strong>?</p>`,
          html: `<div class="text-center text-5xl py-4">🕑💬</div>`,
          guess: { options: [
              { label: '02:15', ok: true },
              { label: '02:45', ok: false },
              { label: '12:15', ok: false },
          ] },
          doneText: `Kvart över två = 02:15! Kvart är 15 minuter och "över" betyder att de passerat — visaren har klättrat en fjärdedel nerför höger sida. 🎉` },
        { text: `<p><strong>Sista testet — fällan!</strong> Vilken tid är <strong>"halv nio"</strong>?</p>`,
          html: `<div class="text-center text-5xl py-4">🕘💬</div>`,
          guess: { options: [
              { label: '09:30', ok: false },
              { label: '08:30', ok: true },
              { label: '09:00', ok: false },
          ] },
          doneText: `08:30! "Halv nio" är halvvägs MOT nio — alltså 8:30, inte 9:30! Den som svarade 09:30 gick i svenskans mest klassiska klockfälla — men inte du! 🎉` },
    ] };
}
