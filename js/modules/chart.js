// js/modules/chart.js — autogenererad av split.py från original.html
import { addReward, playSound, resetStreak, state } from '../core.js';
import { setHintSteps } from '../hints.js';
import { randInt, showFeedback, shuffleArray } from '../utils.js';
import { renderBarChartSVG, renderPieChartSVG, renderLineChartSVG, renderMultiLineSVG } from '../visuals.js';

/* =============================================================
   16. MODUL 13: DIAGRAM & STATISTIK
============================================================== */
export function setChartSubMode(mode) {
    playSound('click');
    state.chartSubMode = mode;
    ['mix', 'read', 'diff', 'prop'].forEach(m => {
        const btn = document.getElementById(`chart-sub-${m}`);
        if (!btn) return;
        btn.className = 'px-3 py-1 rounded-xl text-xs sm:text-sm font-extrabold ' +
            (m === mode ? 'bg-purple-600 text-white' : 'bg-white border border-purple-200 text-slate-700');
    });
    generateChartQuestion();
}

export function generateChartQuestion() {
    document.getElementById('chart-feedback').classList.add('hidden');
    document.getElementById('chart-next-wrap').classList.add('hidden');

    const isHard = state.difficulty === 'hard';
    const themes = isHard
        ? [
            {
                title: 'Sålda biljetter på skolfesten',
                items: [
                    { label: 'Åk 3', icon: '🎟️', val: [15, 25, 35][randInt(0, 2)] },
                    { label: 'Åk 4', icon: '🎪', val: [20, 30, 40][randInt(0, 2)] },
                    { label: 'Åk 5', icon: '🎭', val: [25, 35, 45][randInt(0, 2)] },
                    { label: 'Åk 6', icon: '🎶', val: [10, 15, 30][randInt(0, 2)] }
                ]
            },
            {
                title: 'Lästa sidor i läsutmaningen',
                items: [
                    { label: 'Måndag', icon: '📖', val: [20, 30, 40][randInt(0, 2)] },
                    { label: 'Tisdag', icon: '📚', val: [15, 25, 35][randInt(0, 2)] },
                    { label: 'Onsdag', icon: '🔖', val: [30, 40, 50][randInt(0, 2)] },
                    { label: 'Torsdag', icon: '🦉', val: [10, 20, 25][randInt(0, 2)] }
                ]
            }
          ]
        : [
            {
                title: 'Klassens favoritfrukt',
                items: [
                    { label: 'Äpple', icon: '🍎', val: randInt(3, 9) },
                    { label: 'Banan', icon: '🍌', val: randInt(2, 8) },
                    { label: 'Jordgubbe', icon: '🍓', val: randInt(4, 10) },
                    { label: 'Päron', icon: '🍐', val: randInt(2, 7) }
                ]
            },
            {
                title: 'Husdjur i klassen',
                items: [
                    { label: 'Hund', icon: '🐶', val: randInt(4, 10) },
                    { label: 'Katt', icon: '🐱', val: randInt(3, 9) },
                    { label: 'Kanin', icon: '🐰', val: randInt(2, 7) },
                    { label: 'Hamster', icon: '🐹', val: randInt(1, 6) }
                ]
            }
          ];
    const theme = themes[randInt(0, themes.length - 1)];
    const items = theme.items;

    let mode = state.chartSubMode;
    if (mode === 'mix') mode = ['read', 'diff', 'pie', 'line', 'prop', 'multiline'][randInt(0, 5)];
    if (mode === 'pie') return genPieChart();
    if (mode === 'prop') return genPropChart();
    if (mode === 'line') { state.chartTask = buildLineTask(); return mountChartPart(); }
    if (mode === 'multiline') { state.chartTask = buildMultiLineTask(); return mountChartPart(); }

    // stapeldiagram: read/diff blir flerdelade uppgifter
    state.chartTask = buildBarTask(mode, theme, items);
    return mountChartPart();
}

// Uppgiftsläget: en uppgift = ett scenario + deluppgifter a) b) c) …
// Pie/prop kör fortsatt enkelfrågor. Varje part bär allt som behövs
// för att monteras; diagrammet ser identiskt ut genom hela uppgiften.
const PASS_LENGTH = 3;
const PART_LETTERS = ['a', 'b', 'c', 'd', 'e'];

// värdena skrivs ut ovanpå staplarna bara på Lätt — där är matchningen
// etikett↔tal själva övningen. På Medel/Utmaning ska skalan användas.
const barShowValues = () => state.difficulty === 'easy';
const barOpts = () => ({ hideValues: !barShowValues() });

function barPart(badge, qText, answer, hints, theme, items, extra) {
    return { badge, qText, answer, hints,
        visual: renderBarChartSVG(theme.title, items, [], false, barOpts()),
        extra: { kind: 'bar', ...(extra || {}) } };
}

function buildBarTask(mode, theme, items) {
    const diff = state.difficulty;
    const parts = [];
    const n = items.length;

    const mkRead = (idx) => {
        const target = items[idx];
        return barPart('📊 Läs av stapeldiagram',
            `Hur många visar stapeln för ${target.label} (${target.icon})?`,
            target.val,
            [`<p>Hitta stapeln för <strong>${target.label} ${target.icon}</strong> och följ den streckade linjen rakt ut till siffrorna till vänster (ligger toppen mitt emellan två streck är det mitt emellan talen!):</p>
              ${renderBarChartSVG(theme.title, items, [idx], false, barOpts())}`,
             `<p>Stapeln för <strong>${target.label}</strong> visar <strong>${target.val}</strong>!</p>`],
            theme, items);
    };

    const mkReadExtreme = (wantMax) => {
        const vals = items.map(i => i.val);
        const idx = wantMax ? vals.indexOf(Math.max(...vals)) : vals.indexOf(Math.min(...vals));
        const target = items[idx];
        const adj = wantMax ? 'HÖGSTA' : 'LÄGSTA';
        return barPart('📊 Hitta och läs av',
            `Hur många visar den ${adj} stapeln?`,
            target.val,
            [`<p>Två steg i en fråga! Först: hitta vilken stapel som är <strong>${adj.toLowerCase()}</strong> — du behöver inte läsa av exakt, bara jämföra höjderna med ögat.</p>`,
             `<p>Den ${adj.toLowerCase()} stapeln är <strong>${target.label} ${target.icon}</strong>! Läs av den mot skalan: <strong>${target.val}</strong>!</p>
              ${renderBarChartSVG(theme.title, items, [idx], false, barOpts())}`],
            theme, items);
    };

    const pickPair = (avoidEqual = true) => {
        let i1 = randInt(0, n - 1), i2 = randInt(0, n - 1), guard = 0;
        while ((i2 === i1 || (avoidEqual && items[i1].val === items[i2].val)) && guard++ < 60) {
            i1 = randInt(0, n - 1); i2 = randInt(0, n - 1);
        }
        return [i1, i2];
    };

    const mkDiff = () => {
        const [i1, i2] = pickPair();
        const highIdx = items[i1].val > items[i2].val ? i1 : i2;
        const lowIdx = highIdx === i1 ? i2 : i1;
        const high = items[highIdx], low = items[lowIdx];
        const answer = high.val - low.val;
        return barPart('⚖️ Jämför två staplar',
            `Hur många fler valde ${high.label.toLowerCase()} (${high.icon}) än ${low.label.toLowerCase()} (${low.icon})?`,
            answer,
            [`<p><strong>Steg 1:</strong> Läs av båda staplarna: <strong>${high.label} = ${high.val}</strong> och <strong>${low.label} = ${low.val}</strong>:</p>
              ${renderBarChartSVG(theme.title, items, [highIdx, lowIdx], true, barOpts())}`,
             `<p><strong>Steg 2:</strong> Räkna ut skillnaden mellan dem:</p>
              <div class="my-2 flex items-center justify-center gap-2 font-display font-bold text-base">
                 <span>${high.val} − ${low.val}</span>
                 <span class="hint-arrow-nudge text-purple-600">➔</span>
                 <span class="px-4 py-1 rounded-2xl bg-purple-100 border-2 border-purple-400 text-purple-950">${answer} fler</span>
              </div>`],
            theme, items);
    };

    const mkSumPair = () => {
        const [i1, i2] = pickPair(false);
        const a = items[i1], b = items[i2];
        const answer = a.val + b.val;
        return barPart('➕ Lägg ihop två staplar',
            `Hur många valde ${a.label.toLowerCase()} (${a.icon}) och ${b.label.toLowerCase()} (${b.icon}) tillsammans?`,
            answer,
            [`<p><strong>Steg 1:</strong> Läs av båda staplarna: <strong>${a.label} = ${a.val}</strong> och <strong>${b.label} = ${b.val}</strong>:</p>
              ${renderBarChartSVG(theme.title, items, [i1, i2], true, barOpts())}`,
             `<p><strong>Steg 2:</strong> Lägg ihop dem — "tillsammans" betyder nästan alltid addition:</p>
              <div class="my-2 flex items-center justify-center gap-2 font-display font-bold text-base">
                 <span>${a.val} + ${b.val}</span>
                 <span class="hint-arrow-nudge text-purple-600">➔</span>
                 <span class="px-4 py-1 rounded-2xl bg-purple-100 border-2 border-purple-400 text-purple-950">${answer} totalt</span>
              </div>`],
            theme, items);
    };

    const mkTotal = () => {
        const answer = items.reduce((sum, it) => sum + it.val, 0);
        return barPart('➕ Totalen i diagrammet',
            'Hur många svarade totalt i hela undersökningen?',
            answer,
            [`<p>Läs av alla fyra staplarna: <strong>${items.map(i => `${i.label} (${i.val})`).join(', ')}</strong>.</p>`,
             `<p>Lägg ihop alla staplarna:</p>
              <div class="my-2 flex flex-wrap items-center justify-center gap-2 font-display font-bold text-base">
                 <span>${items.map(i => i.val).join(' + ')}</span>
                 <span class="hint-arrow-nudge text-purple-600">➔</span>
                 <span class="px-4 py-1 rounded-2xl bg-purple-100 border-2 border-purple-400 text-purple-950">${answer} totalt</span>
              </div>`],
            theme, items);
    };

    const mkPairCompare = () => {
        const pair1Sum = items[0].val + items[1].val;
        const pair2Sum = items[2].val + items[3].val;
        if (pair1Sum === pair2Sum) return null;
        const firstBigger = pair1Sum > pair2Sum;
        const bigPair = firstBigger ? [items[0], items[1]] : [items[2], items[3]];
        const smallPair = firstBigger ? [items[2], items[3]] : [items[0], items[1]];
        const bigSum = Math.max(pair1Sum, pair2Sum);
        const smallSum = Math.min(pair1Sum, pair2Sum);
        const answer = bigSum - smallSum;
        return barPart('🚀 Tvåsteg • Jämför par av staplar',
            `Hur många fler hade ${bigPair[0].label} och ${bigPair[1].label} tillsammans än ${smallPair[0].label} och ${smallPair[1].label} tillsammans?`,
            answer,
            [`<p><strong>Steg 1:</strong> Lägg ihop det första paret: <strong>${bigPair[0].val} + ${bigPair[1].val} = ${bigSum}</strong>.</p>`,
             `<p><strong>Steg 2:</strong> Lägg ihop det andra paret: <strong>${smallPair[0].val} + ${smallPair[1].val} = ${smallSum}</strong>.</p>`,
             `<p><strong>Steg 3:</strong> Räkna ut skillnaden: <strong>${bigSum} − ${smallSum} = ${answer}</strong>!</p>`],
            theme, items);
    };

    if (mode === 'read') {
        const i1 = randInt(0, n - 1);
        let i2 = randInt(0, n - 1);
        while (i2 === i1) i2 = randInt(0, n - 1);
        parts.push(mkRead(i1), mkRead(i2));
        if (diff !== 'easy') parts.push(mkReadExtreme(Math.random() < 0.5));
    } else {
        parts.push(mkDiff(), mkSumPair());
        if (diff !== 'easy') {
            parts.push(mkTotal());
            if (diff === 'hard') {
                const pc = mkPairCompare();
                if (pc) parts.push(pc);
            }
        }
    }
    return { parts, partIdx: 0, kind: 'bar' };
}

/* ---------- Linjediagram som uppgift ---------- */
function buildLineTask() {
    const diff = state.difficulty;
    const days = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'];
    const fullDay = (i) => ['måndagen', 'tisdagen', 'onsdagen', 'torsdagen', 'fredagen', 'lördagen', 'söndagen'][i];
    const lo = diff === 'easy' ? 2 : diff === 'medium' ? -4 : -9;
    const hi = diff === 'easy' ? 12 : diff === 'medium' ? 10 : 8;
    let cur = randInt(Math.max(0, lo), hi - 3);
    const points = days.map(d => {
        cur += randInt(-4, 4);
        cur = Math.max(lo, Math.min(hi + 4, cur));
        return { label: d, val: cur };
    });
    const line = (opts = {}) => `<div class="flex justify-center">${renderLineChartSVG('Temperaturen en vecka i februari', points, opts)}</div>`;

    const mkRead = (idx) => ({
        badge: '📈 Avläs linjediagram',
        qText: `Hur många grader var det på ${fullDay(idx)}?`,
        answer: points[idx].val,
        hints: [
            `<p>Hitta <strong>${points[idx].label}</strong> längs nederkanten och följ den streckade linjen upp till punkten — läs sen av mot skalan till vänster. Den streckade noll-linjen skiljer plus från minus!</p>`,
            `<p>Punkten för ${points[idx].label} ligger på <strong>${points[idx].val} grader</strong>!</p>`
        ],
        visual: line({ guideIdx: idx }),
        extra: { kind: 'line' },
    });

    const mkDiff = () => {
        let i1 = randInt(0, 6), i2 = randInt(0, 6), guard = 0;
        while ((i2 === i1 || points[i1].val === points[i2].val) && guard++ < 80) { i1 = randInt(0, 6); i2 = randInt(0, 6); }
        if (diff === 'hard') {
            const cross = [];
            for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) {
                if (a !== b && points[a].val !== points[b].val && points[a].val > 0 && points[b].val < 0) cross.push([a, b]);
            }
            if (cross.length && Math.random() < 0.7) [i1, i2] = cross[randInt(0, cross.length - 1)];
        }
        const a = points[i1], b = points[i2];
        const warm = a.val > b.val ? a : b;
        const cold = a.val > b.val ? b : a;
        const answer = warm.val - cold.val;
        const crosses = (warm.val > 0 && cold.val < 0);
        return {
            badge: '📈 Jämför dagar',
            qText: `Hur många grader varmare var det på ${fullDay(days.indexOf(warm.label))} än på ${fullDay(days.indexOf(cold.label))}?`,
            answer,
            hints: [
                `<p>Läs av båda punkterna: <strong>${warm.label} = ${warm.val}°</strong> och <strong>${cold.label} = ${cold.val}°</strong>.${crosses ? ' Observera att den ena ligger <strong>under</strong> noll-linjen!' : ''}</p>`,
                crosses
                    ? `<p>Passerar noll! Hoppa först till 0: <strong>${warm.val} + ${Math.abs(cold.val)} = ${answer}</strong> graders skillnad!</p>`
                    : `<p>Skillnaden: <strong>${warm.val} − ${cold.val} = ${answer}</strong> grader!</p>`
            ],
            visual: line(),
            extra: { kind: 'line' },
        };
    };

    const i1 = randInt(0, 6);
    let i2 = randInt(0, 6);
    while (i2 === i1) i2 = randInt(0, 6);
    const parts = [mkRead(i1), mkRead(i2)];
    if (diff !== 'easy') parts.push(mkDiff());
    return { parts, partIdx: 0, kind: 'line' };
}

/* ---------- Två linjer som uppgift ---------- */
const MULTILINE_SCENARIOS = [
    { names: ['Maria', 'Mikael'], unit: 'sidor', per: 'dag', perPlural: 'dagar', verb: 'läst', verbPres: 'läser', title: 'Läsutmaningen' },
    { names: ['Sara', 'Ali'], unit: 'kronor', per: 'vecka', perPlural: 'veckor', verb: 'sparat', verbPres: 'sparar', title: 'Vem sparar mest?' },
    { names: ['Elin', 'Oscar'], unit: 'meter', per: 'minut', perPlural: 'minuter', verb: 'hunnit', verbPres: 'springer', title: 'Lunchlöpet' },
];

function buildMultiLineTask() {
    const diff = state.difficulty;
    const sc = MULTILINE_SCENARIOS[randInt(0, MULTILINE_SCENARIOS.length - 1)];
    const xMax = diff === 'easy' ? 4 : diff === 'medium' ? 5 : 6;

    const ratePick = () => diff === 'easy'
        ? [10, 20, 30, 40, 50][randInt(0, 4)]
        : diff === 'medium'
            ? [5, 10, 15, 20, 25, 30, 40][randInt(0, 6)]
            : [5, 10, 15, 20, 25, 30, 35, 45][randInt(0, 7)];
    let rA = ratePick(), rB = ratePick();
    while (rB === rA) rB = ratePick();

    let startA = 0, startB = 0, catchDay = null;
    if (diff === 'hard' && Math.random() < 0.55) {
        if (rA < rB) { const t = rA; rA = rB; rB = t; }
        catchDay = randInt(2, 4);
        startB = catchDay * (rA - rB);
    }

    const series = [
        { name: sc.names[0], color: '#0284c7', rate: rA, start: startA },
        { name: sc.names[1], color: '#e11d48', rate: rB, start: startB },
    ];
    const svg = (opts = {}) => `<div class="flex justify-center">${renderMultiLineSVG(
        `${sc.title} — ${sc.unit} per ${sc.per}`, xMax, series, { ...opts, xCaption: sc.perPlural })}</div>`;
    const valAt = (i, x) => series[i].start + series[i].rate * x;
    const part = (badge, qText, answer, hints, guide) => ({
        badge, qText, answer, hints, visual: svg(guide || {}), extra: { kind: 'multiline' },
    });

    const mkRead = (si) => {
        const x = randInt(2, xMax);
        const answer = valAt(si, x);
        return part('📈 Avläs linjen',
            `Hur många ${sc.unit} har ${series[si].name} ${sc.verb} efter ${x} ${sc.perPlural}?`,
            answer,
            [`<p>Hitta <strong>${x}</strong> på den vågräta axeln (${sc.perPlural}) och följ linjen rakt upp tills du möter <strong>${series[si].name}s</strong> linje. Titta i legenden vilken färg som är ${series[si].name}!</p>${svg({ guideX: x, guideSeries: si })}`,
             `<p>Följ sen den streckade linjen rakt ut till vänster och läs av siffran: <strong>${answer} ${sc.unit}</strong>!</p>`],
            { guideX: x, guideSeries: si });
    };

    const mkRate = () => {
        const si = randInt(0, 1);
        const answer = series[si].rate;
        return part('📈 Hur brant är linjen?',
            `Hur många ${sc.unit} ${sc.verbPres} ${series[si].name} varje ${sc.per}?`,
            answer,
            [`<p>Titta hur mycket linjen stiger på <strong>en enda ${sc.per}</strong>! Välj två prickar som ligger en ${sc.per} isär — t.ex. vid 0 och 1.</p>
              <p>Vid ${sc.per} 0 är ${series[si].name} på <strong>${valAt(si, 0)}</strong> och vid ${sc.per} 1 på <strong>${valAt(si, 1)}</strong> ${sc.unit}.</p>`,
             `<p>Ökningen per ${sc.per}: <strong>${valAt(si, 1)} − ${valAt(si, 0)} = ${answer}</strong> ${sc.unit}!
              Ju brantare linje, desto snabbare ${sc.verbPres} man — det är därför den som ${sc.verbPres} mest varje ${sc.per} har den linje som lutar mest.</p>`],
            {});
    };

    const mkDiff = () => {
        const x = randInt(3, xMax);
        const [fast, slow] = rA > rB ? [0, 1] : [1, 0];
        const answer = valAt(fast, x) - valAt(slow, x);
        return part('⚖️ Jämför linjerna',
            `Hur många fler ${sc.unit} har ${series[fast].name} ${sc.verb} än ${series[slow].name} efter ${x} ${sc.perPlural}?`,
            answer,
            [`<p>Läs av båda linjerna vid <strong>${x} ${sc.perPlural}</strong>: ${series[fast].name} har ${sc.verb} <strong>${valAt(fast, x)}</strong> och ${series[slow].name} <strong>${valAt(slow, x)}</strong> ${sc.unit}.</p>${svg({ guideX: x, guideSeries: fast })}`,
             `<p>Räkna ut skillnaden: <strong>${valAt(fast, x)} − ${valAt(slow, x)} = ${answer}</strong>!</p>
              <p class="mt-1 text-sky-800">Knep: du kan också bara mäta <strong>mellanrummet</strong> mellan linjerna vid ${x} ${sc.perPlural} — det växer ju hela tiden!</p>`],
            { guideX: x, guideSeries: fast });
    };

    const mkInverse = () => {
        const si = randInt(0, 1);
        const x = randInt(2, xMax);
        const target = valAt(si, x);
        return part('🔄 Läs baklänges',
            `Efter hur många ${sc.perPlural} har ${series[si].name} ${sc.verb} ${target} ${sc.unit}?`,
            x,
            [`<p>Börja på den <strong>lodräta</strong> axeln den här gången! Hitta <strong>${target}</strong> där, följ linjen åt höger tills du träffar ${series[si].name}s linje — och läs sen av rakt <strong>neråt</strong>.</p>${svg({ guideX: x, guideSeries: si })}`,
             `<p>Punkten ligger rakt ovanför <strong>${x}</strong> på ${sc.perPlural}-axeln — alltså efter <strong>${x} ${sc.perPlural}</strong>!</p>`],
            { guideX: x, guideSeries: si });
    };

    const mkCatchup = () => part('🏁 Hunnit ifatt!',
        `${series[1].name} börjar med ett försprång på ${startB} ${sc.unit}, men ${series[0].name} ${sc.verbPres} snabbare! Efter hur många ${sc.perPlural} har ${series[0].name} hunnit ifatt ${series[1].name} — alltså när linjerna korsar varandra?`,
        catchDay,
        [`<p>Där linjerna <strong>korsar varandra</strong> har båda ${sc.verb} exakt lika många ${sc.unit}. Följ linjerna och leta efter korsningen!</p>${svg({ guideX: catchDay, guideSeries: 0 })}`,
         `<p>Vid ${catchDay} ${sc.perPlural} har båda nått <strong>${rA * catchDay}</strong> ${sc.unit} — där korsar linjerna! Svaret är <strong>${catchDay} ${sc.perPlural}</strong>.
          Testa själv: ${series[0].name} ${sc.verbPres} ${rA} × ${catchDay} = ${rA * catchDay}, och ${series[1].name}: ${startB} + ${rB} × ${catchDay} = ${startB + rB * catchDay}.</p>`],
        { guideX: catchDay, guideSeries: 0 });

    let parts;
    if (diff === 'easy') {
        parts = [mkRead(0), mkRead(1)]; // en avläsning per linje — lär legenden!
    } else if (diff === 'medium') {
        parts = [mkRead(randInt(0, 1)), mkRate(), mkDiff()];
    } else {
        parts = [mkRead(randInt(0, 1)), mkRate(), mkDiff(), catchDay ? mkCatchup() : mkInverse()];
    }
    return { parts, partIdx: 0, kind: 'multiline' };
}

/* ---------- Montering av deluppgifter + uppgiftsprogress ---------- */
function mountChartPart() {
    const task = state.chartTask;
    const part = task.parts[task.partIdx];
    mountChart(part.badge, part.qText, part.answer, part.hints, part.visual, part.extra);
    renderChartProgress();
}

function renderChartProgress() {
    const el = document.getElementById('chart-task-progress');
    if (!el) return;
    const task = state.chartTask;
    if (!task || task.parts.length < 2) {
        el.classList.add('hidden');
        el.innerHTML = '';
        return;
    }
    el.classList.remove('hidden');
    const taskNum = Math.min((state.chartPassDone || 0) + 1, PASS_LENGTH);
    const chips = task.parts.map((pt, i) => {
        const letter = PART_LETTERS[i];
        if (i < task.partIdx || task.done) {
            return `<span class="w-7 h-7 rounded-full bg-emerald-500 text-white font-display font-bold text-sm flex items-center justify-center" title="Del ${letter}) — klar!">✓</span>`;
        }
        if (i === task.partIdx) {
            return `<span class="w-7 h-7 rounded-full bg-purple-600 text-white font-display font-bold text-sm flex items-center justify-center ring-2 ring-purple-300" title="Del ${letter}) — nu">${letter}</span>`;
        }
        return `<span class="w-7 h-7 rounded-full bg-white border-2 border-slate-300 text-slate-400 font-display font-bold text-sm flex items-center justify-center" title="Del ${letter})">${letter}</span>`;
    }).join('');
    el.innerHTML = `
        <span class="text-xs font-extrabold text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-1 mr-1">Uppgift ${taskNum} av ${PASS_LENGTH}</span>
        ${chips}`;
}

// Nästa-knappen: vidare i uppgiften om det finns delar kvar,
// annars ny uppgift (och nytt pass när passet är avklarat).
export function chartNext() {
    playSound('click');
    const task = state.chartTask;
    if (task && task.partIdx < task.parts.length - 1) {
        task.partIdx++;
        document.getElementById('chart-feedback').classList.add('hidden');
        document.getElementById('chart-next-wrap').classList.add('hidden');
        mountChartPart();
        return;
    }
    if ((state.chartPassDone || 0) >= PASS_LENGTH) state.chartPassDone = 0;
    generateChartQuestion();
}

function mountChart(badge, qText, answer, hints, visualHTML, extra) {
    state.currentChart = { answer, ...(extra || {}) };
    // dölj uppgiftschipsen — mountChartPart visar dem igen direkt efter
    // om uppgiften faktiskt har flera delar (legacy-vägarna pie/prop
    // går hit direkt och ska aldrig se chips från en tidigare uppgift)
    const prog = document.getElementById('chart-task-progress');
    if (prog) { prog.classList.add('hidden'); prog.innerHTML = ''; }
    document.getElementById('chart-mode-badge').textContent = badge;
    document.getElementById('chart-question-text').textContent = qText;
    document.getElementById('chart-visual-container').innerHTML = visualHTML;
    setHintSteps('chart', hints);

    const optsEl = document.getElementById('chart-options');
    const typeEl = document.getElementById('chart-type-wrap');
    if (state.inputModes.chart === 'choice') {
        optsEl.classList.remove('hidden');
        typeEl.classList.add('hidden');
        const set = new Set([answer]);
        if (extra && extra.choices) extra.choices.forEach(c => set.add(c));
        let guard = 0;
        while (set.size < 4 && guard++ < 200) {
            const cand = answer + [-3, -2, -1, 1, 2, 3, 4][randInt(0, 6)];
            if (cand >= 0) set.add(cand);
        }
        const arr = shuffleArray([...set]).slice(0, 4);
        if (!arr.includes(answer)) arr[randInt(0, 3)] = answer;
        optsEl.innerHTML = shuffleArray(arr).map(v => `
            <button onclick="checkChartChoice(${v})" class="btn-3d bg-white hover:bg-purple-50 border-3 border-purple-300 rounded-2xl py-4 font-display font-bold text-2xl text-slate-900">
                ${v}
            </button>
        `).join('');
    } else {
        optsEl.classList.add('hidden');
        typeEl.classList.remove('hidden');
        const inp = document.getElementById('chart-type-input');
        inp.value = '';
        inp.focus();
    }
}

/* ---------- Cirkeldiagram: andelar kopplade till bråk av antal ---------- */
const PIE_THEMES = [
    { title: 'Favoritdjur i klassen', cats: [['Hund', '🐶'], ['Katt', '🐱'], ['Kanin', '🐰'], ['Fågel', '🐦']] },
    { title: 'Favoritsport', cats: [['Fotboll', '⚽'], ['Simning', '🏊'], ['Ridning', '🐴'], ['Dans', '💃']] },
    { title: 'Sätt att åka till skolan', cats: [['Cykel', '🚲'], ['Gång', '🚶'], ['Buss', '🚌'], ['Bil', '🚗']] },
];
// uppdelningar av helheten i bråkdelssektorer: [täljare, gemensam nämnare] per sektor
function genPieChart() {
    state.chartTask = null;
    const diff = state.difficulty;
    // välj partition: lista av bråk-delpunkter i åttondelar/fjärdedelar
    const parts = diff === 'easy'
        ? [[[4, 8], [2, 8], [2, 8]], [[1, 2], [1, 4], [1, 4]]][randInt(0, 1)]
        : diff === 'medium'
            ? [[[1, 2], [1, 4], [1, 8], [1, 8]], [[3, 4], [1, 8], [1, 8]], [[1, 2], [3, 8], [1, 8]]][randInt(0, 2)]
            : [[[5, 8], [2, 8], [1, 8]], [[3, 8], [3, 8], [2, 8]], [[1, 2], [1, 4], [1, 8], [1, 8]], [[4, 8], [3, 8], [1, 8]]][randInt(0, 3)];
    const total = diff === 'easy' ? wTot([8, 16]) : wTot([16, 24]);
    const theme = PIE_THEMES[randInt(0, PIE_THEMES.length - 1)];
    const cats = shuffleArray([...theme.cats]).slice(0, parts.length);
    const items = parts.map((p, i) => ({
        label: cats[i][0], icon: cats[i][1],
        val: p[0] / p[1], // renderaren skalar proportionellt — summan är 1
        fracLabel: fracStr(p[0], p[1]),
        frac: p[0] / p[1],
    }));

    function fracStr(a, b) {
        // förkorta: 4/8 → 1/2, 2/8 → 1/4
        const gcd = (x, y) => y ? gcd(y, x % y) : x;
        const d = gcd(a, b);
        return `${a / d}/${b / d}`;
    }
    function wTot(arr) { return arr[randInt(0, arr.length - 1)]; }

    const pieVisual = () => `<div class="text-center font-bold text-slate-600 text-sm mb-1">${theme.title} — ${total} elever</div>${renderPieChartSVG(items, { fracLabels: true })}`;

    // två frågetyper: avläs antal för en sektor, eller (svår) skillnad mellan två
    const twoStep = diff === 'hard' && items.length >= 3 && Math.random() < 0.5;
    let answer, qText, hints, badge;
    if (twoStep) {
        const sorted = [...items].sort((a, b) => b.frac - a.frac);
        const big = sorted[0], small = sorted[sorted.length - 1];
        const bigN = Math.round(big.frac * total), smallN = Math.round(small.frac * total);
        answer = bigN - smallN;
        badge = '🥧 Tvåsteg • Cirkeldiagram';
        qText = `Hur många fler elever röstade på ${big.label.toLowerCase()} än på ${small.label.toLowerCase()}?`;
        hints = [
            `<p><strong>Steg 1:</strong> ${big.label} är ${big.fracLabel} av ${total} elever. Räkna som "bråk av antal": <strong>${total} ÷ ${big.fracLabel.split('/')[1]} × ${big.fracLabel.split('/')[0]} = ${bigN}</strong>.</p>`,
            `<p><strong>Steg 2:</strong> ${small.label} är ${small.fracLabel} av ${total}: <strong>${total} ÷ ${small.fracLabel.split('/')[1]}${small.fracLabel.split('/')[0] !== '1' ? ' × ' + small.fracLabel.split('/')[0] : ''} = ${smallN}</strong>.</p>`,
            `<p><strong>Steg 3:</strong> Skillnaden: <strong>${bigN} − ${smallN} = ${answer}</strong>!</p>`
        ];
    } else {
        const idx = randInt(0, items.length - 1);
        const it = items[idx];
        const [t, n] = it.fracLabel.split('/').map(Number);
        answer = Math.round(it.frac * total);
        badge = '🥧 Cirkeldiagram';
        qText = `${total} elever röstade. Hur många röstade på ${it.label.toLowerCase()}?`;
        hints = [
            `<p>Sektorn för <strong>${it.label} ${it.icon}</strong> är märkt <strong>${it.fracLabel}</strong> — det är andelen av helheten.</p>
             <div class="flex justify-center my-1">${renderPieChartSVG(items.map((x, i) => ({ ...x })), { fracLabels: true, dimExcept: idx })}</div>`,
            `<p>Räkna som "bråk av antal": <strong>${total} ÷ ${n}${t > 1 ? ' × ' + t : ''} = ${answer}</strong>. Alltså <strong>${answer}</strong> elever!</p>`
        ];
    }
    mountChart(badge, qText, answer, hints, pieVisual());
}




/* ---------- Proportionalitet: linje genom origo ---------- */
// x-axeln = antal, y-axeln = kostnad/mängd. Linjen genom origo ÄR sambandet.
function propGraphSVG({ u, xmax, n1, c1, showPointValues, xLabel, yLabel }) {
    const W = 330, H = 235, padL = 44, padB = 36, padT = 14, padR = 14;
    const iw = W - padL - padR, ih = H - padT - padB;
    const ymax = u * xmax;
    const X = x => padL + (x / xmax) * iw;
    const Y = y => padT + ih - (y / ymax) * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" style="width:min(330px,100%)" xmlns="http://www.w3.org/2000/svg">`;
    for (let x = 0; x <= xmax; x++) {
        s += `<line x1="${X(x)}" y1="${padT}" x2="${X(x)}" y2="${padT + ih}" stroke="#e2e8f0" stroke-width="1"/>`;
        s += `<text x="${X(x)}" y="${padT + ih + 15}" text-anchor="middle" font-size="11" font-weight="700" fill="#64748b">${x}</text>`;
    }
    for (let x = 0; x <= xmax; x++) {
        const y = u * x;
        s += `<line x1="${padL}" y1="${Y(y)}" x2="${padL + iw}" y2="${Y(y)}" stroke="#e2e8f0" stroke-width="1"/>`;
        if (x % 2 === 0) s += `<text x="${padL - 6}" y="${Y(y) + 4}" text-anchor="end" font-size="11" font-weight="700" fill="#64748b">${y}</text>`;
    }
    s += `<line x1="${padL}" y1="${padT + ih}" x2="${padL + iw}" y2="${padT + ih}" stroke="#475569" stroke-width="2"/>`;
    s += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ih}" stroke="#475569" stroke-width="2"/>`;
    // Sambandet: linjen genom origo
    s += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(xmax)}" y2="${Y(ymax)}" stroke="#8b5cf6" stroke-width="3.5" stroke-linecap="round"/>`;
    for (let x = 1; x <= xmax; x++) {
        const y = u * x;
        s += `<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#8b5cf6" stroke="#fff" stroke-width="1.5"/>`;
        if (showPointValues) s += `<text x="${X(x)}" y="${Y(y) - 8}" text-anchor="middle" font-size="10" font-weight="800" fill="#6d28d9">${y}</text>`;
    }
    // Den givna punkten är ringad och märkt — det är informationen eleven har
    s += `<circle cx="${X(n1)}" cy="${Y(c1)}" r="8" fill="none" stroke="#0284c7" stroke-width="3"/>`;
    const lx = Math.min(X(n1) + 12, W - 96);
    s += `<text x="${lx}" y="${Y(c1) - 10}" font-size="11" font-weight="800" fill="#0369a1">${n1} ${xLabel} = ${c1} ${yLabel}</text>`;
    // axelbenämningar
    s += `<text x="${padL + iw / 2}" y="${H - 2}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569">antal (${xLabel})</text>`;
    s += `<text x="12" y="${padT + ih / 2}" text-anchor="middle" font-size="11" font-weight="800" fill="#475569" transform="rotate(-90 12 ${padT + ih / 2})">${yLabel}</text>`;
    return s + '</svg>';
}

const PROP_SCENARIOS = [
    { icon: '🍬', xLabel: 'kg', yUnit: 'kr', uMin: 20, uMax: 50,
      fwd: (n1, c1, n2) => `${n1} kg godis kostar ${c1} kr. Vad kostar ${n2} kg?`,
      inv: (n1, c1, y2) => `${n1} kg godis kostar ${c1} kr. Hur många kg godis får man för ${y2} kr?`,
      perWhat: 'per kg' },
    { icon: '🍎', xLabel: 'st', yUnit: 'kr', uMin: 2, uMax: 6,
      fwd: (n1, c1, n2) => `${n1} äpplen kostar ${c1} kr. Vad kostar ${n2} äpplen?`,
      inv: (n1, c1, y2) => `${n1} äpplen kostar ${c1} kr. Hur många äpplen får man för ${y2} kr?`,
      perWhat: 'per äpple' },
    { icon: '🧃', xLabel: 'liter', yUnit: 'kr', uMin: 8, uMax: 15,
      fwd: (n1, c1, n2) => `${n1} liter juice kostar ${c1} kr. Vad kostar ${n2} liter?`,
      inv: (n1, c1, y2) => `${n1} liter juice kostar ${c1} kr. Hur många liter juice får man för ${y2} kr?`,
      perWhat: 'per liter' },
    { icon: '🎟️', xLabel: 'st', yUnit: 'kr', uMin: 10, uMax: 25,
      fwd: (n1, c1, n2) => `${n1} biljetter till simhallen kostar ${c1} kr. Vad kostar ${n2} biljetter?`,
      inv: (n1, c1, y2) => `${n1} biljetter till simhallen kostar ${c1} kr. Hur många biljetter får man för ${y2} kr?`,
      perWhat: 'per biljett' },
    { icon: '🍕', xLabel: 'st', yUnit: 'bitar', uMin: 4, uMax: 8, noMoney: true,
      fwd: (n1, c1, n2) => `På ${n1} pizzor går det ${c1} bitar. Hur många bitar går det på ${n2} pizzor?`,
      inv: (n1, c1, y2) => `På ${n1} pizzor går det ${c1} bitar. Hur många pizzor behövs för ${y2} bitar?`,
      perWhat: 'per pizza' },
    { icon: '🍬', xLabel: 'st', yUnit: 'kulor', uMin: 8, uMax: 15, noMoney: true,
      fwd: (n1, c1, n2) => `I ${n1} påsar finns det ${c1} kulor. Hur många kulor finns det i ${n2} påsar?`,
      inv: (n1, c1, y2) => `I ${n1} påsar finns det ${c1} kulor. Hur många påsar behövs för ${y2} kulor?`,
      perWhat: 'per påse' }
];

function genPropChart() {
    state.chartTask = null;
    const diff = state.difficulty;
    const scen = PROP_SCENARIOS[randInt(0, PROP_SCENARIOS.length - 1)];
    const money = !scen.noMoney;

    let n1, n2, inverse;
    if (diff === 'easy') {
        n1 = 1;
        n2 = randInt(2, 5);
        inverse = false;
    } else if (diff === 'medium') {
        n1 = randInt(3, 6);
        do { n2 = randInt(5, 9); } while (n2 === n1);
        inverse = Math.random() < 0.3;
    } else {
        n1 = randInt(3, 8);
        do { n2 = randInt(6, 12); } while (n2 === n1);
        inverse = Math.random() < 0.5;
    }
    const u = randInt(scen.uMin, scen.uMax);
    const c1 = u * n1;
    const xmax = Math.max(n1, n2) + 2;
    const answer = inverse ? n2 : u * n2;
    const y2 = u * n2;

    const qText = inverse ? scen.inv(n1, c1, y2) : scen.fwd(n1, c1, n2);
    const badge = inverse ? '📉 Proportionalitet — baklänges' : '📈 Proportionalitet';

    const visual = `<div class="flex flex-col items-center gap-1">
        ${propGraphSVG({ u, xmax, n1, c1, showPointValues: diff === 'easy', xLabel: scen.xLabel, yLabel: scen.yUnit })}
        <div class="text-[11px] font-extrabold text-purple-800">Linjen visar sambandet — den går alltid genom 0 (0 ${scen.xLabel} kostar 0!)</div>
    </div>`;

    // Ledtrådar: enhetsmetoden först, grafstrategin som stöd
    const unitStep = inverse
        ? `<p><strong>Steg 1:</strong> räkna ut vad EN ${scen.xLabel} kostar/ger: ${c1} ÷ ${n1} = <strong>${u} ${scen.yUnit} ${scen.perWhat}</strong>.</p>`
        : `<p><strong>Steg 1:</strong> räkna ut vad EN ${scen.xLabel} kostar: ${c1} ÷ ${n1} = <strong>${u} ${scen.yUnit} ${scen.perWhat}</strong>.</p>`;
    const solveStep = inverse
        ? `<p><strong>Steg 2:</strong> hur många ${u}-${scen.yUnit}-bitar ryms i ${y2}? ${y2} ÷ ${u} = <strong>${answer}</strong>!</p>
           <p class="mt-1 text-purple-900">Kolla i grafen: vid linjen är ${y2} ${scen.yUnit} exakt vid ${answer} ${scen.xLabel}.</p>`
        : `<p><strong>Steg 2:</strong> multiplicera! ${n2} × ${u} = <strong>${answer} ${scen.yUnit}</strong>!</p>
           <p class="mt-1 text-purple-900">Kolla i grafen: linjen vid ${n2} ${scen.xLabel} ligger exakt på ${answer}.</p>`;
    const hints = [
        `<p>Nyckeln är att det är <strong>lika mycket ${scen.perWhat}</strong> hela tiden — det är därför linjen är rak genom origo!</p>`,
        unitStep,
        solveStep
    ];

    // Fällor: den additiva missuppfattningen är den stora —
    // "5 fler äpplen" betyder INTE "5 kr till"!
    const trapFeedback = {};
    const traps = new Set();
    if (!inverse && n2 > n1) {
        const addTrap = c1 + (n2 - n1);
        traps.add(addTrap);
        trapFeedback[addTrap] = `🪤 Det där är plus-fällan! ${n2 - n1} fler kostar inte ${n2 - n1} ${scen.yUnit} — varje ${scen.xLabel} kostar ju ${u} ${scen.yUnit}! ${n2 - n1} extra kostar ${n2 - n1} × ${u} = ${(n2 - n1) * u} ${scen.yUnit}.`;
    }
    if (!inverse && n2 < n1) {
        const addTrap = c1 - (n1 - n2);
        traps.add(addTrap);
        trapFeedback[addTrap] = `🪤 Det där är minus-fällan! ${n1 - n2} färre betyder inte ${n1 - n2} ${scen.yUnit} mindre — varje ${scen.xLabel} kostar ju ${u} ${scen.yUnit}!`;
    }
    if (!inverse) {
        traps.add(c1 + n2);
        traps.add(u * (n2 + 1));
        if (n2 > 1) traps.add(u * (n2 - 1));
        traps.add(c1 * 2);
    } else {
        traps.add(y2 - c1);
        traps.add(n2 + 1);
        if (n2 > 1) traps.add(n2 - 1);
        traps.add(n1 * 2);
    }
    traps.delete(answer);
    const trapArr = [...new Set([...traps])].filter(v => v > 0);
    while (trapArr.length > 3) trapArr.splice(randInt(0, trapArr.length - 1), 1);

    mountChart(badge, qText, answer, hints, visual, { choices: trapArr, trapFeedback, kind: 'prop' });
}

// 📐 Proportionalitet: sambandet är en rak linje genom origo, och
// enhetsmetoden är nyckeln — med plus-fällan som varningssteg.
function buildPropDemo() {
    const row = (x, y, delay) => `
        <div class="demo-pop flex items-center justify-center gap-3" style="animation-delay:${delay}s">
            <span class="px-3 py-1.5 rounded-xl bg-purple-100 border border-purple-300 font-extrabold text-purple-900 text-sm w-24 text-center">${x}</span>
            <span class="text-purple-400 font-extrabold">➔</span>
            <span class="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-extrabold text-sm w-24 text-center">${y}</span>
        </div>`;
    const table = (rows) => `<div class="flex flex-col gap-1.5 items-center my-2">${rows}</div>`;
    const popEq = (txt, delay) => `<div class="demo-pop font-display font-extrabold text-xl sm:text-2xl text-purple-800 mt-2" style="animation-delay:${delay}s">${txt}</div>`;
    const graph = propGraphSVG({ u: 40, xmax: 5, n1: 1, c1: 40, showPointValues: true, xLabel: 'kg', yLabel: 'kr' });
    return { steps: [
        { text: `<p>1 kg godis kostar 40 kr. Vad kostar 2 kg? 3 kg? Priset växer <strong>i samma takt</strong> som antalet — det kallas <strong>proportionalitet</strong>. I en graf blir det en <strong>rak linje genom noll</strong>!</p>`,
          html: `<div class="flex justify-center">${graph}</div>` },
        { text: `<p>Se hur det växer — varje kg lägger till <strong>lika mycket</strong> (40 kr). Det är därför linjen är rak:</p>`,
          html: table(
              row('1 kg', '40 kr', 0.2) +
              row('2 kg', '80 kr', 0.8) +
              row('3 kg', '120 kr', 1.4) +
              row('4 kg', '160 kr', 2.0)) +
              popEq('+40 varje gång — alltid samma steg!', 2.6) },
        { text: `<p>Men ofta berättar man inte vad EN kostar! <strong>4 äpplen kostar 16 kr</strong> — vad kostar 9 äpplen? Knepet: <strong>räkna ut EN först!</strong></p>`,
          html: `<div class="flex flex-col items-center gap-2 my-2">
              <div class="demo-pop flex gap-2 text-2xl" style="animation-delay:0.3s">🍎🍎🍎🍎 <span class="font-extrabold text-purple-800 text-lg self-center">= 16 kr</span></div>
              ${popEq('16 ÷ 4 = <strong>4 kr per äpple</strong>!', 1.0)}
          </div>` },
        { text: `<p>Nu är resten lätt: 9 äpplen är <strong>9 gånger</strong> styckpriset:</p>`,
          html: `<div class="flex flex-col items-center gap-1 my-2">
              ${popEq('9 × 4 = <strong>36 kr</strong>!', 0.4)}
              <div class="demo-pop text-xs font-extrabold text-purple-900 mt-1" style="animation-delay:1.0s">Kolla i grafen nästa gång — linjen vid 9 ligger exakt på 36!</div>
          </div>` },
        { text: `<p>Se upp för plus-fällan! "5 fler äpplen" betyder INTE "5 kr till" — varje äpple kostar ju <strong>4 kr</strong>, så 5 extra kostar 5 × 4 = 20 kr extra!</p>`,
          warn: true,
          html: `
            <div class="flex flex-col items-center gap-3 my-2">
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white line-through opacity-60" style="background:#94a3b8;animation-delay:0.2s">16 + 5 = 21 kr?</div>
                <div class="demo-pop text-2xl" style="animation-delay:0.6s">❌</div>
              </div>
              <div class="flex items-center gap-2">
                <div class="demo-pop px-4 py-2 rounded-xl text-sm font-extrabold text-white" style="background:#16a34a;animation-delay:0.9s">16 + 20 = 36 kr!</div>
                <div class="demo-pop text-2xl" style="animation-delay:1.2s">✅</div>
              </div>
            </div>` },
        { text: `<p><strong>Din tur!</strong> I 3 påsar finns 24 kulor. Hur många kulor finns i 5 påsar?</p>`,
          html: table(row('3 påsar', '24 kulor', 0.2) + row('5 påsar', '?', 0.8)),
          guess: { options: [
              { label: '26 kulor', ok: false },
              { label: '40 kulor', ok: true },
              { label: '30 kulor', ok: false },
          ] },
          doneText: `40 kulor! En påse är 24 ÷ 3 = 8 kulor — och 5 × 8 = 40. (26 var plus-fällan: 24 + 2!) 🎉` },
    ] };
}

function setNextLabel(html) {
    const btn = document.getElementById('chart-next-btn');
    if (btn) btn.innerHTML = html;
}

export function checkChartChoice(val) {
    if (!document.getElementById('chart-next-wrap').classList.contains('hidden')) return;
    const { answer } = state.currentChart;
    if (val === answer) {
        const task = state.chartTask;
        const isMulti = task && task.parts.length >= 2;
        const isLastPart = !task || task.partIdx >= task.parts.length - 1;

        if (!isLastPart) {
            addReward(1);
            const nextLetter = PART_LETTERS[task.partIdx + 1];
            showFeedback('chart-feedback', true,
                `🎉 Rätt! Del <strong>${PART_LETTERS[task.partIdx]})</strong> är klar — fortsätt på samma diagram!`);
            setNextLabel(`Vidare till ${nextLetter}) ➔`);
        } else if (isMulti) {
            task.done = true;
            renderChartProgress();
            state.chartPassDone = (state.chartPassDone || 0) + 1;
            if (state.chartPassDone >= PASS_LENGTH) {
                addReward(6); // 1 för svaret + 5 passbonus — en enda stor celebering
                showFeedback('chart-feedback', true,
                    `🏆 <strong>PASSET KLART!</strong> Du har löst ${PASS_LENGTH} hela uppgifter! <span class="text-amber-600">+5 bonusstjärnor ⭐</span>`);
                document.getElementById('chart-visual-container').innerHTML = `
                    <div class="py-6 px-4 demo-pop">
                        <div class="text-6xl mb-2">🦉🎉</div>
                        <div class="font-display font-bold text-2xl sm:text-3xl text-purple-900 mb-1">PASSET KLART!</div>
                        <p class="font-bold text-slate-700">${PASS_LENGTH} uppgifter avklarade — Olle är jätterstolt!<br>
                        <span class="text-amber-600">+5 bonusstjärnor ⭐</span></p>
                        <p class="mt-2 text-sm font-bold text-slate-500">Bra jobbat! Vill du fortsätta finns ett nytt pass — eller ta en paus, du är värd det.</p>
                    </div>`;
                setNextLabel('🎉 Nytt pass ➔');
            } else {
                addReward(3); // 1 för svaret + 2 uppgiftsbonus
                showFeedback('chart-feedback', true,
                    `🎉 Rätt — och <strong>hela uppgiften är klar!</strong> Alla ${task.parts.length} delar! <span class="text-amber-600">+2 bonusstjärnor ⭐</span>`);
                setNextLabel(`Nästa uppgift ➔ <span class="text-xs opacity-80">(${state.chartPassDone} av ${PASS_LENGTH} i passet)</span>`);
            }
        } else {
            addReward(1);
            showFeedback('chart-feedback', true, `🎉 Rätt avläst! Svaret är ${answer}!`);
            setNextLabel('Nästa diagramfråga ➔');
        }
        document.getElementById('chart-next-wrap').classList.remove('hidden');
    } else {
        resetStreak();
        const trapMsg = state.currentChart.trapFeedback && state.currentChart.trapFeedback[val];
        const generic = state.currentChart.kind === 'prop'
            ? `🤔 Inte riktigt ${val} – räkna ut vad EN kostar först, eller läs av linjen i grafen!`
            : state.currentChart.kind === 'multiline'
                ? `🤔 Inte riktigt ${val} – kolla i legenden vilken färg som är vem, och följ linjen ut till axlarna!`
                : `🤔 Inte riktigt ${val} – följ stapelns topp ut till siffrorna till vänster!`;
        showFeedback('chart-feedback', false, trapMsg || generic);
    }
}

export function checkChartTyped() {
    const val = parseInt(document.getElementById('chart-type-input').value, 10);
    if (isNaN(val)) return;
    checkChartChoice(val);
}

// "Visa mig": läs av stapeldiagrammet mot skalan.
export function buildChartDemoSteps() {
    if (state.chartSubMode === 'pie') return buildPieDemo();
    if (state.chartSubMode === 'line') return buildLineDemo();
    if (state.chartSubMode === 'prop') return buildPropDemo();
    if (state.chartSubMode === 'multiline') return buildMultiLineDemo();
    const items = [{ label: '🍎', val: 6 }, { label: '🍌', val: 9 }, { label: '🍇', val: 4 }, { label: '🍓', val: 7 }];
    const chart = (hi = [], bracket = false) => `<div class="flex justify-center">${renderBarChartSVG('Favoritfrukt i klassen', items, hi, bracket)}</div>`;
    return { steps: [
        { text: `<p>Ett <strong>stapeldiagram</strong> visar antal som staplar – ju <strong>högre</strong> stapel, desto <strong>fler</strong> röster!</p>`,
          html: chart() },
        { text: `<p>Läs av en stapel: följ dess <strong>topp</strong> rakt ut mot <strong>skalan till vänster</strong>. 🍌 når upp till <strong>9</strong>!</p>`,
          html: chart([1]) },
        { text: `<p>Jämför: störst är 🍌 (<strong>9</strong>) och minst är 🍇 (<strong>4</strong>). Skillnaden är <strong>9 − 4 = 5</strong>!</p>`,
          html: chart([1, 2], true) },
        { text: `<p>Gissa <strong>inte</strong> på höjden med ögat – en stapel mellan två linjer är lätt att läsa fel på. Följ alltid rutlinjen till siffran!</p>`,
          warn: true,
          html: chart([3]) },
        { text: `<p><strong>Din tur!</strong> Hur många röstade på 🍓?</p>`,
          html: chart([3]),
          guess: { options: [
              { label: '6', ok: false },
              { label: '7', ok: true },
              { label: '8', ok: false },
          ] },
          doneText: `🍓 når upp till <strong>7</strong>! 🎉` },
    ] };
}

function buildPieDemo() {
    const items = [
        { label: 'Fotboll', icon: '⚽', val: 1 / 2, fracLabel: '1/2' },
        { label: 'Simning', icon: '🏊', val: 1 / 4, fracLabel: '1/4' },
        { label: 'Dans', icon: '💃', val: 1 / 4, fracLabel: '1/4' },
    ];
    const pie = (opts = {}) => renderPieChartSVG(items, { fracLabels: true, ...opts });
    return { steps: [
        { text: `<p>Ett <strong>cirkeldiagram</strong> visar <strong>andelar av en helhet</strong> – hela cirkeln är alla röster, och varje tårtbit är en andel. Titta när bitarna växer fram!</p>`,
          html: `<div class="flex justify-center">${renderPieChartSVG(items, { stagger: true })}</div>` },
        { text: `<p>Hälften av cirkeln är röd – fotboll fick <strong>hälften</strong> av rösterna, ${'1/2'}. Simning och dans fick en <strong>fjärdedel</strong> var.</p>`,
          html: `<div class="flex justify-center">${pie()}</div>` },
        { text: `<p>Räkna antal med samma knep som "bråk av antal": om <strong>20 elever</strong> röstade är fotboll 20 ÷ 2 = <strong>10 elever</strong>!</p>`,
          html: `<div class="demo-pop font-display font-bold text-2xl text-center text-violet-700">1/2 av 20 = 20 ÷ 2 = 10</div>` },
        { text: `<p>Och en fjärdedel? 20 ÷ 4 = <strong>5 elever</strong> var för simning och dans. Kontrollräkna alltid: 10 + 5 + 5 = 20 – hela cirkeln!</p>`,
          html: `<div class="demo-pop font-display font-bold text-xl text-center text-slate-700">bitarna tillsammans = helheten ✓</div>` },
        { text: `<p><strong>Din tur!</strong> 16 elever röstade. Simning är ${'1/4'} av cirkeln – hur många elever är det?</p>`,
          html: `<div class="flex justify-center">${pie({ dimExcept: 1 })}</div>`,
          guess: { options: [
              { label: '2', ok: false },
              { label: '4', ok: true },
              { label: '8', ok: false },
          ] },
          doneText: 'Rätt! 16 ÷ 4 = 4 elever. Bråk av antal fast i diagramform! 🎉' },
    ] };
}

function buildMultiLineDemo() {
    // Maria börjar på noll men läser 30 sidor/dag; Mikael har 60 sidors
    // försprång men läser bara 10/dag — de möts dag 3 (båda på 90).
    const series = [
        { name: 'Maria', color: '#0284c7', rate: 30, start: 0 },
        { name: 'Mikael', color: '#e11d48', rate: 10, start: 60 },
    ];
    const chart = (opts = {}) => `<div class="flex justify-center">${renderMultiLineSVG(
        'Läsutmaningen — sidor per dag', 5, series, { ...opts, xCaption: 'dagar' })}</div>`;
    return { steps: [
        { text: `<p>Här är <strong>två linjer i samma diagram</strong>! Maria och Mikael tävlar om vem som läser mest. <strong>Teckenförklaringen</strong> längst ner visar vem som är vem: blå är Maria, röd är Mikael.</p>`,
          html: chart() },
        { text: `<p>Varje punkt visar hur många sidor man läst <strong>sammanlagt</strong> den dagen. Avläs Marias linje dag 3: följ den röda streckade linjen upp, sen den blå ut mot skalan — <strong>90 sidor</strong>!</p>`,
          html: chart({ guideX: 3, guideSeries: 0 }) },
        { text: `<p>Hur snabbt läser man? Det syns på hur <strong>brant</strong> linjen är! Marias linje stiger 30 sidor varje dag — Mikaels bara 10. Brantare linje = fortare läsare.</p>`,
          html: `<div class="flex justify-center gap-6 items-center font-display font-bold text-lg">
              <div class="text-center"><div class="text-sky-600">Maria 📈</div><div class="demo-pop text-sky-700">+30 sidor/dag</div></div>
              <div class="text-center"><div class="text-rose-600">Mikael 📉</div><div class="demo-pop text-rose-700">+10 sidor/dag</div></div>
          </div>` },
        { text: `<p>Men vänta — Mikaels linje börjar på <strong>60</strong>! Han hade redan läst 60 sidor när utmaningen startade. Trots försprånget hinner Maria <strong>ifatt</strong>: dag 3 möts linjerna — båda har läst 90 sidor. Där linjerna korsar har Maria hunnit ifatt!</p>`,
          html: chart({ guideX: 3, guideSeries: 0 }) },
        { text: `<p><strong>Din tur!</strong> Titta på hur brant Mikaels linje är — hur många sidor läser han <strong>varje dag</strong>?</p>`,
          html: chart(),
          guess: { options: [
              { label: '60 sidor', ok: false },
              { label: '10 sidor', ok: true },
              { label: '30 sidor', ok: false },
          ] },
          doneText: 'Rätt! Mikaels linje stiger bara 10 sidor per dag — 60 var hans försprång, inte hans tempo! 🎉' },
    ] };
}

function buildLineDemo() {
    const points = [
        { label: 'Mån', val: 2 }, { label: 'Tis', val: 5 }, { label: 'Ons', val: 3 },
        { label: 'Tor', val: -1 }, { label: 'Fre', val: -4 }, { label: 'Lör', val: 0 }, { label: 'Sön', val: 3 },
    ];
    const line = (opts = {}) => `<div class="flex justify-center">${renderLineChartSVG('Temperaturen en vecka', points, opts)}</div>`;
    return { steps: [
        { text: `<p>Ett <strong>linjediagram</strong> visar hur något <strong>förändras över tid</strong>. Varje punkt är en dag – linjen visar hur temperaturen rörde sig.</p>`,
          html: line({ stagger: true }) },
        { text: `<p>Avläs en punkt: hitta dagen längs nederkanten, följ den streckade linjen upp och läs skalan åt vänster. Tisdag var <strong>5 grader</strong>.</p>`,
          html: line({ guideIdx: 1 }) },
        { text: `<p>Den streckade <strong>noll-linjen</strong> är viktig! Punkter under den är minusgrader – fredag var <strong>−4 grader</strong>.</p>`,
          html: line({ guideIdx: 4 }) },
        { text: `<p>Jämföra två dagar över noll? Hoppa till noll först! Tisdag 5° mot fredag −4°: 5 + 4 = <strong>9 graders skillnad</strong>.</p>`,
          html: `<div class="demo-pop font-display font-bold text-xl text-center text-violet-700">5° → 0° är 5 steg, 0° → −4° är 4 steg: 5 + 4 = 9</div>` },
        { text: `<p><strong>Din tur!</strong> Hur många grader var det på onsdagen?</p>`,
          html: line({ guideIdx: 2 }),
          guess: { options: [
              { label: '2°', ok: false },
              { label: '3°', ok: true },
              { label: '−3°', ok: false },
          ] },
          doneText: 'Rätt! Onsdagens punkt ligger på 3 grader – över noll-linjen! 🎉' },
    ] };
}

