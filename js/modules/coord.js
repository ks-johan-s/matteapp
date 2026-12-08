// js/modules/coord.js — Koordinatsystem: läs av och placera punkter.
// Första kvadranten på Lätt/Medel, alla fyra kvadranterna på Utmaning.
// Minnesgreppet i hintarna: "först korridoren (x), sen hissen (y)".
import { playSound, resetStreak, state } from '../core.js';
import { setHintSteps } from '../hints.js';
import { randInt, showFeedback, shuffleArray } from '../utils.js';
import { renderTaskProgress, taskPartCorrect, taskNext, hideTaskProgress } from '../taskflow.js';

function coordRanges() {
    const d = state.difficulty;
    if (d === 'easy') return { minX: 0, maxX: 5, minY: 0, maxY: 5 };
    if (d === 'medium') return { minX: 0, maxX: 10, minY: 0, maxY: 10 };
    return { minX: -5, maxX: 5, minY: -5, maxY: 5 };
}

function randomLatticePoint(r) {
    return { x: randInt(r.minX, r.maxX), y: randInt(r.minY, r.maxY) };
}

function fmtPt(x, y) {
    return `(${x}, ${y})`;
}

/* ---------- SVG-rutnätet ----------
   points: [{x,y,label,color}] fasta punkter (avläsning)
   placed: {x,y} den punkt eleven själv placerat
   interactive: klickbara osynliga celler som snappar till heltalsgitter
   guides: {x,y} streckade hjälplinjer till axlarna + koordinatetiketter */
function coordGridSVG(opts) {
    const { minX, maxX, minY, maxY } = opts;
    const points = opts.points || [];
    const size = 420;
    const padL = 36, padR = 26, padT = 30, padB = 34;
    const nx = maxX - minX, ny = maxY - minY;
    const iw = size - padL - padR, ih = size - padT - padB;
    const cell = Math.min(iw / nx, ih / ny);
    const plotW = cell * nx, plotH = cell * ny;
    const ox = padL + (iw - plotW) / 2, oy = padT + (ih - plotH) / 2;
    const px = x => ox + (x - minX) * cell;
    const py = y => oy + plotH - (y - minY) * cell;

    let s = `<svg viewBox="0 0 ${size} ${size}" style="width:min(420px,100%);touch-action:manipulation" xmlns="http://www.w3.org/2000/svg">`;

    // rutnätslinjer
    for (let x = minX; x <= maxX; x++) {
        s += `<line x1="${px(x)}" y1="${oy}" x2="${px(x)}" y2="${oy + plotH}" stroke="#e2e8f0" stroke-width="1.2"/>`;
    }
    for (let y = minY; y <= maxY; y++) {
        s += `<line x1="${ox}" y1="${py(y)}" x2="${ox + plotW}" y2="${py(y)}" stroke="#e2e8f0" stroke-width="1.2"/>`;
    }

    // axlar — genom origo om noll finns i intervallet, annars i kanterna
    const axisY = (minY <= 0 && maxY >= 0) ? py(0) : py(minY);
    const axisX = (minX <= 0 && maxX >= 0) ? px(0) : px(minX);
    s += `<line x1="${ox}" y1="${axisY}" x2="${ox + plotW + 8}" y2="${axisY}" stroke="#475569" stroke-width="2.5"/>`;
    s += `<polygon points="${ox + plotW + 14},${axisY} ${ox + plotW + 4},${axisY - 5} ${ox + plotW + 4},${axisY + 5}" fill="#475569"/>`;
    s += `<line x1="${axisX}" y1="${oy + plotH}" x2="${axisX}" y2="${oy - 8}" stroke="#475569" stroke-width="2.5"/>`;
    s += `<polygon points="${axisX},${oy - 14} ${axisX - 5},${oy - 4} ${axisX + 5},${oy - 4}" fill="#475569"/>`;
    // axelbokstäver
    s += `<text x="${ox + plotW + 16}" y="${axisY + 4}" font-family="Fredoka" font-weight="700" font-size="14" fill="#334155">x</text>`;
    s += `<text x="${axisX - 4}" y="${oy - 18}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#334155">y</text>`;

    // tal längs axlarna — x under x-axeln, y till vänster om y-axeln (origo bara en gång)
    for (let x = minX; x <= maxX; x++) {
        if (x === 0 && minY <= 0 && maxY >= 0) continue; // nollan sätts vid origo nedan
        s += `<text x="${px(x)}" y="${axisY + 16}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11" fill="#64748b">${x}</text>`;
    }
    for (let y = minY; y <= maxY; y++) {
        if (y === 0) continue;
        s += `<text x="${axisX - 7}" y="${py(y) + 4}" text-anchor="end" font-family="Nunito" font-weight="800" font-size="11" fill="#64748b">${y}</text>`;
    }
    if (minX <= 0 && maxX >= 0 && minY <= 0 && maxY >= 0) {
        s += `<text x="${axisX - 7}" y="${axisY + 15}" text-anchor="end" font-family="Nunito" font-weight="800" font-size="11" fill="#64748b">0</text>`;
    }

    // streckade hjälplinjer till axlarna (i hints och som avslöjande stöd)
    if (opts.guides) {
        const g = opts.guides;
        s += `<line x1="${px(g.x)}" y1="${py(g.y)}" x2="${px(g.x)}" y2="${axisY}" stroke="#0284c7" stroke-width="2" stroke-dasharray="5 4"/>`;
        s += `<line x1="${px(g.x)}" y1="${py(g.y)}" x2="${axisX}" y2="${py(g.y)}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5 4"/>`;
        s += `<circle cx="${px(g.x)}" cy="${axisY}" r="4" fill="#0284c7"/>`;
        s += `<circle cx="${axisX}" cy="${py(g.y)}" r="4" fill="#e11d48"/>`;
    }

    // fasta punkter med bokstav
    for (const p of points) {
        s += `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="8" fill="${p.color || '#e11d48'}" stroke="#fff" stroke-width="2.5"/>`;
        if (p.label) s += `<text x="${px(p.x)}" y="${py(p.y) - 14}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="${p.color || '#e11d48'}" stroke="#fff" stroke-width="3" paint-order="stroke">${p.label}</text>`;
    }

    // elevens placerade punkt
    if (opts.placed) {
        s += `<circle cx="${px(opts.placed.x)}" cy="${py(opts.placed.y)}" r="9" fill="#0284c7" stroke="#fff" stroke-width="2.5" class="coord-placed-dot"/>`;
    }

    // klickbara celler — var och en centrerad på ett heltalsgitter, snappar exakt
    if (opts.interactive) {
        for (let x = minX; x <= maxX; x++) {
            for (let y = minY; y <= maxY; y++) {
                const half = cell / 2;
                s += `<rect class="coord-cell" x="${px(x) - half}" y="${py(y) - half}" width="${cell}" height="${cell}" onclick="placeCoordAt(${x}, ${y})"><title>(${x}, ${y})</title></rect>`;
            }
        }
    }
    s += `</svg>`;
    return s;
}

export function setCoordSubMode(mode) {
    playSound('click');
    state.coordSubMode = mode;
    generateCoordQuestion();
}

export function generateCoordQuestion() {
    document.getElementById('coord-feedback').classList.add('hidden');
    document.getElementById('coord-next-wrap').classList.add('hidden');

    let mode = state.coordSubMode || 'read';
    if (mode === 'mix') mode = Math.random() < 0.5 ? 'read' : 'place';
    state.coordTask = mode === 'read' ? buildCoordReadTask() : buildCoordPlaceTask();
    mountCoordPart();
}

/* ---------- Uppgiftsbyggare ----------
   Avläsning: flera bokstavspunkter i SAMMA rutnät — eleven läser av
   dem en i taget, och sista delen (Medel/Utmaning) är en tvåstegsfråga:
   hitta punkten som ligger högst upp/längst till höger och läs av den.
   Placering: punkterna placeras en i taget och rätt placerade prickar
   stannar kvar i grönt — rutnätet fylls på under uppgiftens gång. */

function distinctPoints(r, n) {
    const pts = [];
    let guard = 0;
    while (pts.length < n && guard++ < 200) {
        const p = randomLatticePoint(r);
        if (!pts.some(q => q.x === p.x && q.y === p.y)) pts.push(p);
    }
    return pts;
}

function readHints(r, pt, label) {
    const grid = (opts = {}) => coordGridSVG({ ...r, ...opts });
    return [
        `<p>Börja alltid med <strong>x</strong>! Tänk: <strong>först korridoren, sen hissen</strong> — gå längs marken (x-axeln) tills du står rakt under punkt ${label}. Vilket tal står du på då?</p>
         <div class="flex justify-center">${grid({ guides: { x: pt.x, y: pt.y } })}</div>`,
        `<p>Nu hissen! Titta vågrätt ut mot y-axeln. De streckade linjerna visar vägen:</p>
         <div class="flex justify-center">${grid({ guides: { x: pt.x, y: pt.y } })}</div>`,
        `<p>x-koordinaten är <strong>${pt.x}</strong> och y-koordinaten är <strong>${pt.y}</strong> — punkt ${label} är <strong>${fmtPt(pt.x, pt.y)}</strong>. Kom ihåg: x kommer alltid före y, i bokstavsordning!</p>`
    ];
}

function buildCoordReadTask() {
    const diff = state.difficulty;
    const r = coordRanges();
    const neg = r.minX < 0;
    const nPts = diff === 'easy' ? 2 : 3;
    const pts = distinctPoints(r, nPts);
    const labels = ['A', 'B', 'C'];
    const points = pts.map((p, i) => ({ ...p, label: labels[i] }));
    const grid = () => coordGridSVG({ ...r, points });

    const mkRead = (i) => ({
        mode: 'read',
        badge: neg ? '📍 Läs av punkten — alla kvadranter' : '📍 Läs av punkten',
        qText: `Vilka koordinater har punkt ${labels[i]}?`,
        answer: { x: pts[i].x, y: pts[i].y },
        hints: readHints(r, pts[i], labels[i]),
        visual: grid(),
    });

    const parts = [mkRead(0), mkRead(1)];

    if (nPts >= 3) {
        // tvåstegsavslut: hitta extrem punkten först, läs sen av den —
        // välj den dimension där extremvärdet är unikt, annars läs av C
        const ys = pts.map(p => p.y), xs = pts.map(p => p.x);
        const maxY = Math.max(...ys), maxX = Math.max(...xs);
        let extreme = null, dir = null;
        if (ys.filter(v => v === maxY).length === 1) {
            extreme = pts[ys.indexOf(maxY)]; dir = 'högst upp';
        } else if (xs.filter(v => v === maxX).length === 1) {
            extreme = pts[xs.indexOf(maxX)]; dir = 'längst till höger';
        }
        if (extreme) {
            const li = pts.indexOf(extreme);
            parts.push({
                mode: 'read',
                badge: '🔍 Hitta och läs av',
                qText: `Vilka koordinater har punkten som ligger ${dir}?`,
                answer: { x: extreme.x, y: extreme.y },
                hints: [
                    `<p>Två steg i en! Först: vilket av punkterna ligger <strong>${dir}</strong>? Jämför dem med ögat — du behöver inte läsa av exakt ännu.</p>
                     <div class="flex justify-center">${grid()}</div>`,
                    `<p>Det är punkt <strong>${labels[li]}</strong>! Läs nu av den med korridoren och hissen:</p>
                     <div class="flex justify-center">${coordGridSVG({ ...r, points, guides: { x: extreme.x, y: extreme.y } })}</div>`,
                    `<p>Punkten är <strong>${fmtPt(extreme.x, extreme.y)}</strong>!</p>`
                ],
                visual: grid(),
            });
        } else {
            parts.push(mkRead(2));
        }
    }
    return { parts, partIdx: 0, kind: 'coord-read', range: r };
}

function buildCoordPlaceTask() {
    const diff = state.difficulty;
    const r = coordRanges();
    const neg = r.minX < 0;
    const nPts = diff === 'easy' ? 2 : 3;
    const pts = distinctPoints(r, nPts);
    const labels = ['A', 'B', 'C'];
    const task = { parts: [], partIdx: 0, kind: 'coord-place', range: r, placedOk: [] };

    const renderGrid = (pt, showGuides = false) => coordGridSVG({
        ...r,
        interactive: true,
        placed: state.currentCoord?.placed,
        guides: showGuides ? { x: pt.x, y: pt.y } : null,
        points: task.placedOk.map(p => ({ ...p, color: '#059669' })),
    });

    task.parts = pts.map((pt, i) => {
        const walkX = pt.x === 0 ? 'stå kvar vid y-axeln' : (pt.x > 0 ? `gå ${pt.x} steg åt HÖGER` : `gå ${Math.abs(pt.x)} steg åt VÄNSTER`);
        const walkY = pt.y === 0 ? 'stanna vid x-axeln' : (pt.y > 0 ? `åk ${pt.y} steg UPPÅT` : `åk ${Math.abs(pt.y)} steg NEDÅT`);
        return {
            mode: 'place',
            badge: neg ? '🎯 Placera punkten — alla kvadranter' : '🎯 Placera punkten',
            qText: `Placera punkt ${labels[i]} på ${fmtPt(pt.x, pt.y)} — tryck i rutan där den ska ligga!`,
            answer: { x: pt.x, y: pt.y },
            label: labels[i],
            renderGrid: (showGuides) => renderGrid(pt, showGuides),
            hints: [
                `<p>Koordinater läses alltid som <strong>(x, y)</strong> — x först! Tänk: <strong>först korridoren, sen hissen</strong>. Börja alltid i origo, där axlarna korsar varandra.</p>`,
                `<p>Första talet x = ${pt.x}: ${walkX} längs x-axeln. Andra talet y = ${pt.y}: ${walkY} därifrån. Här är vägen:</p>
                 <div class="flex justify-center">${renderGrid(pt, true)}</div>`,
                `<p>Punkten ska ligga där linjerna möts — alltså <strong>${fmtPt(pt.x, pt.y)}</strong>. Tryck på den rutan i rutnätet!</p>`
            ],
        };
    });
    return task;
}

function mountCoordPart() {
    const task = state.coordTask;
    const part = task.parts[task.partIdx];
    state.currentCoord = { mode: part.mode, answer: part.answer, range: task.range, placed: null };
    if (part.mode === 'place') {
        state.currentCoord.render = () => part.renderGrid(false);
        mountCoord(part.badge, part.qText, part.hints, part.renderGrid(false));
    } else {
        mountCoord(part.badge, part.qText, part.hints, part.visual);
    }
    renderTaskProgress('coord', task);
}

export function coordNext() {
    playSound('click');
    if (taskNext('coord', generateCoordQuestion) === 'advance') mountCoordPart();
}

function mountCoord(badge, qText, hints, visualHTML) {
    hideTaskProgress('coord');
    document.getElementById('coord-mode-badge').textContent = badge;
    document.getElementById('coord-question-text').textContent = qText;
    document.getElementById('coord-visual-container').innerHTML = visualHTML;
    setHintSteps('coord', hints);

    const { mode } = state.currentCoord;
    const optsEl = document.getElementById('coord-options');
    const typeEl = document.getElementById('coord-type-wrap');
    const placeEl = document.getElementById('coord-place-wrap');
    optsEl.classList.add('hidden');
    typeEl.classList.add('hidden');
    placeEl.classList.add('hidden');

    if (mode === 'place') {
        placeEl.classList.remove('hidden');
    } else if (state.inputModes.coord === 'choice') {
        optsEl.classList.remove('hidden');
        const { answer, range } = state.currentCoord;
        // smarta distraktorer: omkastade koordinater (det klassiska felet!) och ett-steg-fel
        const set = new Map();
        const key = (x, y) => `${x},${y}`;
        set.set(key(answer.x, answer.y), [answer.x, answer.y]);
        const candidates = [
            [answer.y, answer.x],                       // omkastat — vanligaste misstaget
            [answer.x + 1, answer.y], [answer.x - 1, answer.y],
            [answer.x, answer.y + 1], [answer.x, answer.y - 1],
            [answer.x + 1, answer.y + 1], [answer.y, answer.x + 1],
            // extra varianter så även hörnpunkter kan ge fyra knappar
            [answer.x - 1, answer.y - 1], [answer.x + 2, answer.y], [answer.x, answer.y + 2],
            [answer.x - 2, answer.y], [answer.x, answer.y - 2], [answer.x + 1, answer.y - 1],
            [answer.x - 1, answer.y + 1], [answer.x - 2, answer.y - 2], [answer.x + 2, answer.y + 1],
        ];
        for (const [cx, cy] of candidates) {
            if (set.size >= 4) break;
            if (cx < range.minX || cx > range.maxX || cy < range.minY || cy > range.maxY) continue;
            set.set(key(cx, cy), [cx, cy]);
        }
        const arr = shuffleArray([...set.values()]);
        optsEl.innerHTML = arr.map(([x, y]) => `
            <button onclick="checkCoordChoice(${x}, ${y})" class="btn-3d bg-white hover:bg-sky-50 border-3 border-sky-300 rounded-2xl py-4 font-display font-bold text-xl sm:text-2xl text-slate-900">
                (${x}, ${y})
            </button>
        `).join('');
    } else {
        typeEl.classList.remove('hidden');
        document.getElementById('coord-input-x').value = '';
        document.getElementById('coord-input-y').value = '';
        document.getElementById('coord-input-x').focus();
    }
}

/* ---------- "Visa mig"-genomgångar ----------
   Fasta exempel (inte övningens egen punkt, så demon aldrig avslöjar
   svaret). Avläsningsdemon anpassas efter svårighetsgrad — negativa
   koordinater förklaras bara när de faktiskt förekommer. */
export function buildCoordDemoSteps() {
    const mode = state.coordSubMode === 'place' ? 'place' : 'read';
    return mode === 'place' ? buildCoordPlaceDemo() : buildCoordReadDemo();
}

function buildCoordReadDemo() {
    const r = { minX: 0, maxX: 5, minY: 0, maxY: 5 };
    const pt = { x: 3, y: 4 };
    const grid = (opts = {}) => coordGridSVG({ ...r, points: [{ x: pt.x, y: pt.y, label: 'A' }], ...opts });
    const steps = [
        { text: `<p>Ett <strong>koordinatsystem</strong> är som en karta med två nummerlinjer! Den vågräta linjen är <strong>x-axeln</strong> — tänk på den som en <strong>korridor</strong>. Den lodräta är <strong>y-axeln</strong> — tänk på den som en <strong>hiss</strong>.</p>`,
          html: `<div class="flex justify-center">${grid()}</div>` },
        { text: `<p>Varje punkt har en adress med <strong>två tal</strong>, som (3, 4). För att hitta den: <strong>först korridoren, sen hissen!</strong> Den <strong>blå</strong> streckade linjen visar vägen rakt ner till x-axeln — där står siffran <strong>3</strong>. Det är x-koordinaten.</p>`,
          html: `<div class="flex justify-center">${grid({ guides: { x: pt.x, y: pt.y } })}</div>` },
        { text: `<p>Nu hissen! Följ den <strong>röda</strong> streckade linjen vågrätt ut mot y-axeln — den landar på <strong>4</strong>. Det är y-koordinaten. Punkten A är alltså <strong>(3, 4)</strong>!</p>`,
          html: `<div class="flex justify-center">${grid({ guides: { x: pt.x, y: pt.y } })}</div>` },
        { text: `<p>Kom alltid ihåg ordningen: <strong>x kommer FÖRE y</strong> — både i alfabetet och i parentesen! (3, 4) och (4, 3) är två helt olika platser.</p>`,
          warn: true,
          html: `<div class="demo-pop font-display font-bold text-xl text-center text-violet-700">(3, 4) ≠ (4, 3) — ordningen spelar roll!</div>` },
    ];
    if (state.difficulty === 'hard') {
        const rn = { minX: -5, maxX: 5, minY: -5, maxY: 5 };
        const pn = { x: -2, y: -3 };
        steps.push(
            { text: `<p>På Utmaning finns <strong>alla fyra kvadranterna</strong>! Axlarna korsar varandra vid noll — <strong>origo</strong>. Till vänster om origo är x <strong>negativt</strong>, och under x-axeln är y negativt.</p>`,
              html: `<div class="flex justify-center">${coordGridSVG({ ...rn, points: [{ x: pn.x, y: pn.y, label: 'B' }] })}</div>` },
            { text: `<p>Samma regel gäller! Punkt B: först korridoren — 2 steg åt <strong>vänster</strong> ger x = <strong>−2</strong>. Sen hissen — 3 steg <strong>nedåt</strong> ger y = <strong>−3</strong>. Punkten är <strong>(−2, −3)</strong>.</p>`,
              html: `<div class="flex justify-center">${coordGridSVG({ ...rn, points: [{ x: pn.x, y: pn.y, label: 'B' }], guides: { x: pn.x, y: pn.y } })}</div>` },
        );
    }
    steps.push(
        { text: `<p><strong>Din tur!</strong> Vilka koordinater har punkt A här intill?</p>`,
          html: `<div class="flex justify-center">${coordGridSVG({ ...r, points: [{ x: 4, y: 2, label: 'A' }], guides: { x: 4, y: 2 } })}</div>`,
          guess: { options: [
              { label: '(2, 4)', ok: false },
              { label: '(4, 2)', ok: true },
              { label: '(4, 3)', ok: false },
          ] },
          doneText: 'Rätt! Korridoren först: x = 4. Sen hissen: y = 2. Punkten är (4, 2)! 🎉' },
    );
    return { steps };
}

function buildCoordPlaceDemo() {
    const r = { minX: 0, maxX: 5, minY: 0, maxY: 5 };
    const pt = { x: 2, y: 3 };
    const plain = (opts = {}) => coordGridSVG({ ...r, ...opts });
    const steps = [
        { text: `<p>Nu ska du få två tal — som <strong>(2, 3)</strong> — och själv trycka på rutan där punkten ligger! Börja alltid i <strong>origo</strong>, där axlarna möts nere i hörnet.</p>`,
          html: `<div class="flex justify-center">${plain()}</div>` },
        { text: `<p>Första talet är x = <strong>2</strong>. <strong>Korridoren först!</strong> Gå 2 steg åt höger längs x-axeln — som att räkna rutor på marken.</p>`,
          html: `<div class="flex justify-center">${plain({ guides: { x: pt.x, y: pt.y } })}</div>` },
        { text: `<p>Andra talet är y = <strong>3</strong>. <strong>Sen hissen!</strong> Åk 3 steg uppåt därifrån. Där linjerna möts ska punkten ligga — det är <strong>(2, 3)</strong>!</p>`,
          html: `<div class="flex justify-center">${plain({ guides: { x: pt.x, y: pt.y }, points: [{ x: pt.x, y: pt.y, color: '#0284c7' }] })}</div>` },
    ];
    if (state.difficulty === 'hard') {
        const rn = { minX: -5, maxX: 5, minY: -5, maxY: 5 };
        steps.push(
            { text: `<p>På Utmaning är origo i <strong>mitten</strong>! Negativa tal byter håll: x = <strong>−2</strong> betyder 2 steg åt <strong>vänster</strong> istället, och y = <strong>−3</strong> betyder 3 steg <strong>nedåt</strong> istället för uppåt.</p>`,
              html: `<div class="flex justify-center">${coordGridSVG({ ...rn, guides: { x: -2, y: -3 }, points: [{ x: -2, y: -3, color: '#0284c7' }] })}</div>` },
        );
    }
    steps.push(
        { text: `<p><strong>Din tur!</strong> Punkten <strong>(4, 1)</strong> — vilket spår stämmer?</p>`,
          html: `<div class="flex justify-center">${plain()}</div>`,
          guess: { options: [
              { label: '1 steg höger, 4 upp', ok: false },
              { label: '4 steg höger, 1 upp', ok: true },
              { label: '4 steg upp, 1 höger', ok: false },
          ] },
          doneText: 'Rätt! x = 4 kommer först — 4 steg i korridoren, sen 1 steg i hissen! 🎉' },
    );
    return { steps };
}

export function placeCoordAt(x, y) {
    if (!state.currentCoord || state.currentCoord.mode !== 'place') return;
    if (!document.getElementById('coord-next-wrap').classList.contains('hidden')) return;
    playSound('click');
    state.currentCoord.placed = { x, y };
    document.getElementById('coord-visual-container').innerHTML = state.currentCoord.render();
}

function coordCorrect() {
    // placerade punkter stannar kvar i grönt resten av uppgiften
    const task = state.coordTask;
    if (task && task.kind === 'coord-place' && state.currentCoord.mode === 'place') {
        const part = task.parts[task.partIdx];
        if (!task.placedOk.some(q => q.x === part.answer.x && q.y === part.answer.y)) {
            task.placedOk.push({ x: part.answer.x, y: part.answer.y, label: part.label });
        }
    }
    taskPartCorrect('coord', task, '🎉 Rätt! Du hittade punkten!');
}

export function checkCoordChoice(x, y) {
    if (!document.getElementById('coord-next-wrap').classList.contains('hidden')) return;
    const { answer } = state.currentCoord;
    if (x === answer.x && y === answer.y) return coordCorrect();
    resetStreak();
    if (x === answer.y && y === answer.x && answer.x !== answer.y) {
        showFeedback('coord-feedback', false, `🤔 Nästan! Du har bytt plats på talen — kom ihåg: x kommer FÖRST, sen y. Först korridoren, sen hissen!`);
    } else {
        showFeedback('coord-feedback', false, '🤔 Inte riktigt — följ den streckade vägen: först längs x-axeln, sen uppåt!');
    }
}

export function checkCoordTyped() {
    if (!document.getElementById('coord-next-wrap').classList.contains('hidden')) return;
    const x = parseInt(document.getElementById('coord-input-x').value, 10);
    const y = parseInt(document.getElementById('coord-input-y').value, 10);
    if (isNaN(x) || isNaN(y)) return;
    checkCoordChoice(x, y);
}

export function checkCoordPlaced() {
    if (!document.getElementById('coord-next-wrap').classList.contains('hidden')) return;
    const { answer, placed } = state.currentCoord;
    if (!placed) {
        showFeedback('coord-feedback', false, '👆 Tryck först i rutnätet där du tror punkten ligger!');
        return;
    }
    if (placed.x === answer.x && placed.y === answer.y) return coordCorrect();
    resetStreak();
    if (placed.x === answer.y && placed.y === answer.x && answer.x !== answer.y) {
        showFeedback('coord-feedback', false, `🤔 Du placering är spegelvänd — talen har bytt plats! x = ${answer.x} betyder: börja i origo och gå längs x-axeln FÖRST. Försök igen!`);
    } else {
        const dx = placed.x - answer.x, dy = placed.y - answer.y;
        let dirHint = '';
        if (dx !== 0 && dy === 0) dirHint = ` Du ligger på rätt höjd men ${Math.abs(dx)} steg för långt åt ${dx > 0 ? 'höger' : 'vänster'}!`;
        else if (dy !== 0 && dx === 0) dirHint = ` Du är rakt ovanför/under — ${Math.abs(dy)} steg för ${dy > 0 ? 'högt' : 'lågt'}!`;
        showFeedback('coord-feedback', false, `🤔 Inte riktigt där.${dirHint} Räkna från origo: först x åt sidan, sen y uppåt!`);
    }
}
