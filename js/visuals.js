// js/visuals.js — autogenererad av split.py från original.html
import { formatNumSv } from './utils.js';

// Bråkform/uppställningsform för division: täljaren över nämnaren med
// streck – samma form som kortdivisionens uppställning visar.
export function divStackHTML(top, bottom) {
    return `<span class="div-stack"><span class="div-stack-n">${top}</span><span class="div-stack-line"></span><span class="div-stack-n">${bottom}</span></span>`;
}

// Deklarativ flyganimation: { fly: [{ text, from, to, delay?, cls?,
// hideTarget?, hideSource?, fillText?, fill?, onLand? }] } – en token åker
// från "from"-elementets mitt till "to"-elementets mitt inom rootEl, medan
// målets riktiga innehåll är osynligt tills token landar. Används både i
// "Visa mig"-demon och i 💡-ledtrådskorten.
export function runStepFlights(anim, rootEl) {
    const flights = anim?.fly || [];
    if (!flights.length) return;
    flights.forEach((f, i) => {
        const src = rootEl.querySelector(f.from);
        const dst = rootEl.querySelector(f.to);
        if (!src || !dst) return;
        // Målets innehåll döljs under flygningen så token ser ut att landa:
        // 'color' (default) = osynlig text, ram kvar · 'visibility' = hela
        // formen gömd (klossar, luckor) · false = målet syns hela tiden.
        const hideMode = f.hideTarget === 'visibility' ? 'visibility'
            : (f.hideTarget === false ? 'none' : 'color');
        const hadContent = dst.textContent.trim() !== '';
        if (hideMode === 'visibility') dst.style.visibility = 'hidden';
        else if (hideMode === 'color') dst.style.color = 'transparent';
        const delay = f.delay ?? (300 + i * 220);
        setTimeout(() => {
            // Om användaren hunnit byta steg är elementen borta ur DOM:en.
            if (!rootEl.contains(dst)) {
                if (hideMode === 'visibility') dst.style.visibility = '';
                else if (hideMode === 'color') dst.style.color = '';
                return;
            }
            const r1 = src.getBoundingClientRect();
            const r2 = dst.getBoundingClientRect();
            if (f.hideSource) src.style.visibility = 'hidden';
            const el = document.createElement('span');
            el.className = `demo-fly-token ${f.cls || ''}`;
            el.textContent = f.text;
            el.style.left = `${r1.left + r1.width / 2}px`;
            el.style.top = `${r1.top + r1.height / 2}px`;
            document.body.appendChild(el);
            // Reflow först så transitionen startar – rAF pausas i bakgrundsflikar.
            void el.offsetWidth;
            const dx = (r2.left + r2.width / 2) - (r1.left + r1.width / 2);
            const dy = (r2.top + r2.height / 2) - (r1.top + r1.height / 2);
            el.style.transform = `translate(${dx}px, ${dy}px) scale(0.8)`;
            const land = () => {
                if (!el.isConnected) return;
                el.remove();
                if (f.fillText !== undefined) dst.textContent = f.fillText;
                else if (f.fill !== false && !hadContent) dst.textContent = f.text;
                if (hideMode === 'visibility') dst.style.visibility = '';
                else if (hideMode === 'color') dst.style.color = '';
                dst.classList.remove('carry-pop');
                void dst.offsetWidth;
                dst.classList.add('carry-pop');
                if (f.onLand) f.onLand(dst);
            };
            el.addEventListener('transitionend', land, { once: true });
            setTimeout(land, 780); // fallback om transitionend uteblir
        }, delay);
    });
}

export function buildNumberLineJumpSVG(start, mid, end, lbl1, lbl2, isSub = false) {
    const arcColor = isSub ? '#e11d48' : '#0284c7';
    return `
        <svg viewBox="0 0 360 92" class="w-full max-w-md mx-auto my-2">
            <defs>
                <marker id="nl-arr-${isSub ? 'sub' : 'add'}" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                    <path d="M 0 1 L 6 3.5 L 0 6 z" fill="${arcColor}" />
                </marker>
            </defs>
            <line x1="35" y1="62" x2="325" y2="62" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
            <path d="M 55 58 Q 117 12 176 55" fill="none" stroke="${arcColor}" stroke-width="2.8" marker-end="url(#nl-arr-${isSub ? 'sub' : 'add'})" class="svg-arc-draw" />
            <text x="117" y="22" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="${arcColor}">${lbl1}</text>
            <path d="M 184 58 Q 242 12 301 55" fill="none" stroke="#10b981" stroke-width="2.8" marker-end="url(#nl-arr-${isSub ? 'sub' : 'add'})" class="svg-arc-draw-delay" />
            <text x="242" y="22" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#047857">${lbl2}</text>
            <circle cx="55" cy="62" r="5" fill="#0f172a" data-nl="0" />
            <text x="55" y="82" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#0f172a">${start}</text>
            <circle cx="180" cy="62" r="5" fill="${arcColor}" data-nl="1" />
            <text x="180" y="82" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="${arcColor}">${mid}</text>
            <circle cx="305" cy="62" r="6" fill="#10b981" data-nl="2" />
            <text x="305" y="82" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#065f46">${end}</text>
        </svg>
    `;
}

/* =============================================================
   7. MODUL 4: BALANSVÅGEN
============================================================== */
export function renderScaleSVG(leftText, rightText, tiltDeg = -8) {
    return `
        <svg viewBox="0 0 380 235" class="w-full max-w-md mx-auto">
            <polygon points="155,172 225,172 190,115" fill="#0891b2" />
            <rect x="135" y="170" width="110" height="10" rx="5" fill="#164e63" />
            <g transform="translate(190, 115) rotate(${tiltDeg})">
                <line x1="-135" y1="0" x2="135" y2="0" stroke="#0f172a" stroke-width="6" stroke-linecap="round" />
                <circle cx="0" cy="0" r="9" fill="#f59e0b" stroke="#0f172a" stroke-width="3" />
                <g transform="translate(-125, 0) rotate(${-tiltDeg})">
                    <line x1="-30" y1="35" x2="0" y2="0" stroke="#64748b" stroke-width="2" />
                    <line x1="30" y1="35" x2="0" y2="0" stroke="#64748b" stroke-width="2" />
                    <rect x="-54" y="34" width="108" height="36" rx="12" fill="#e0f2fe" stroke="#0284c7" stroke-width="3" data-pan="left" />
                    <text x="0" y="57" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="#0c4a6e">${leftText}</text>
                </g>
                <g transform="translate(125, 0) rotate(${-tiltDeg})">
                    <line x1="-30" y1="35" x2="0" y2="0" stroke="#64748b" stroke-width="2" />
                    <line x1="30" y1="35" x2="0" y2="0" stroke="#64748b" stroke-width="2" />
                    <rect x="-54" y="34" width="108" height="36" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="3" data-pan="right" />
                    <text x="0" y="57" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="#78350f">${rightText}</text>
                </g>
            </g>
        </svg>
    `;
}

/* =============================================================
   8. MODUL 5: BRÅK, BRÅKTVILLINGAR & PROCENT
============================================================== */
// anim: { popAll } poppar alla bitar i sekvens, { popIdx } poppar en bit,
// { staggerFrom } poppar de fyllda bitarna fr.o.m. indexet en i taget.
// Varianter: pizza (klassikern), kaka (gräddtårta), munk (med hål!), paj.
// Samma geometri — bara palett och dekor skiljer. Bråken är desamma.
export const ROUND_TREATS = {
    pizza: { name: 'pizzan', crust: '#d97706', edge: '#b45309', fill: '#fb7185', base: '#fef3c7', decor: 'pepperoni' },
    kaka:  { name: 'kakan', crust: '#92400e', edge: '#78350f', fill: '#f472b6', base: '#fff7ed', decor: 'dollops' },
    munk:  { name: 'munken', crust: '#b45309', edge: '#92400e', fill: '#c084fc', base: '#fde68a', hole: true, decor: 'sprinkles' },
    paj:   { name: 'pajen', crust: '#a16207', edge: '#854d0e', fill: '#4ade80', base: '#fefce8', decor: 'chips' },
};
// Deterministiska dekor-prickar (samma layout varje gång — inget flimmer).
function treatDecor(decor, cx, cy, r) {
    if (!decor) return '';
    const pts = [];
    for (let i = 0; i < 9; i++) {
        const ang = (i * 2.4 + 0.7) % (Math.PI * 2);
        const rad = r * (0.35 + ((i * 37) % 40) / 100);
        pts.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
    }
    if (decor === 'pepperoni') return pts.map((p, i) => i % 3 ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r * 0.085}" fill="#dc2626" opacity="0.85" stroke="#991b1b" stroke-width="1" />` : `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r * 0.05}" fill="#16a34a" opacity="0.8" />`).join('');
    if (decor === 'sprinkles') return pts.map((p, i) => { const cols = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80']; const rot = (i * 47) % 360; return `<rect x="${(p[0] - r * 0.06).toFixed(1)}" y="${(p[1] - r * 0.02).toFixed(1)}" width="${r * 0.12}" height="${r * 0.045}" rx="${r * 0.02}" fill="${cols[i % 4]}" transform="rotate(${rot} ${p[0].toFixed(1)} ${p[1].toFixed(1)})" opacity="0.9" />`; }).join('');
    if (decor === 'chips') return pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r * 0.06}" fill="#78350f" opacity="0.9" />`).join('');
    if (decor === 'dollops') { // gräddklickar runt kanten + lite strössel inuti
        let out = '';
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            out += `<circle cx="${(cx + r * 0.92 * Math.cos(a)).toFixed(1)}" cy="${(cy + r * 0.92 * Math.sin(a)).toFixed(1)}" r="${r * 0.09}" fill="#fff" opacity="0.95" />`;
        }
        return out + pts.filter((_, i) => i % 2).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r * 0.035}" fill="#be185d" opacity="0.85" />`).join('');
    }
    return '';
}
export function renderPizzaSVG(den, selectedArr, interactive = false, clickPrefix = '', size = 150, anim = null, variant = 'pizza') {
    const pal = ROUND_TREATS[variant] || ROUND_TREATS.pizza;
    const cx = size / 2, cy = size / 2, r = size * 0.42;
    let slicesHtml = '';
    const sliceAnim = (i) => {
        if (!anim) return '';
        const spot = anim.spotIdx === i ? ' demo-spot-svg' : '';
        if (anim.popAll) return `class="demo-slice${spot}" style="animation-delay:${i * 150}ms"`;
        if (anim.staggerFrom !== undefined && i >= anim.staggerFrom && selectedArr.includes(i))
            return `class="demo-slice${spot}" style="animation-delay:${(i - anim.staggerFrom) * 420}ms"`;
        if (anim.popIdx !== undefined && i === anim.popIdx) return `class="demo-slice${spot}"`;
        if (spot) return `class="${spot.trim()}"`;
        return '';
    };

    if (den === 1) {
        const filled = selectedArr.includes(0);
        slicesHtml = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${filled ? pal.fill : pal.base}" stroke="${pal.edge}" stroke-width="3.5" ${sliceAnim(0)} ${interactive ? `onclick="${clickPrefix}(0)" class="cursor-pointer"` : ''} />`;
    } else {
        for (let i = 0; i < den; i++) {
            const a1 = (i / den) * Math.PI * 2 - Math.PI / 2;
            const a2 = ((i + 1) / den) * Math.PI * 2 - Math.PI / 2;
            const x1 = cx + r * Math.cos(a1);
            const y1 = cy + r * Math.sin(a1);
            const x2 = cx + r * Math.cos(a2);
            const y2 = cy + r * Math.sin(a2);
            const largeArc = (1 / den) > 0.5 ? 1 : 0;
            const filled = selectedArr.includes(i);
            const d = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
            const animAttr = sliceAnim(i);
            const cls = animAttr || (interactive ? `class="cursor-pointer hover:opacity-85"` : '');
            slicesHtml += `<path d="${d}" fill="${filled ? pal.fill : pal.base}" stroke="${pal.edge}" stroke-width="2.5" ${cls} ${interactive ? `onclick="${clickPrefix}(${i})"` : ''} />`;
        }
    }

    const hole = pal.hole ? `<circle cx="${cx}" cy="${cy}" r="${r * 0.26}" fill="#fffbeb" stroke="${pal.edge}" stroke-width="2" />` : '';
    const decor = pal.decor && !interactive ? treatDecor(pal.decor, cx, cy, r) : '';
    return `
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="drop-shadow-xs">
            <circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="${pal.crust}" />
            ${slicesHtml}
            ${decor}
            ${hole}
        </svg>
    `;
}

// opts: { hideMarker } ritar linjen utan markör, { markerCls } lägger en
// CSS-klass på markörens inre grupp (t.ex. hoppar in i demon).
export function renderDecimalNumberLineSVG(minVal, maxVal, step, markerVal, interactive = false, showMarkerLabel = true, highlightJumpTo = null, opts = {}) {
    const xStart = 35, xEnd = 365, width = xEnd - xStart;
    const span = maxVal - minVal;
    const totalSteps = Math.round(span / step);
    // Etiketter: heltal/halva för decimalintervall, annars "snygga" heltalssteg
    const labelStep = step < 1
        ? (span <= 2 ? 0.5 : 1)
        : [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(c => span / c <= 8) || 1000;
    const isLabel = (v) => Math.abs(v / labelStep - Math.round(v / labelStep)) < 0.01;
    let ticksHtml = '';

    for (let i = 0; i <= totalSteps; i++) {
        const val = Math.round((minVal + i * step) * 100) / 100;
        const x = xStart + (i / totalSteps) * width;
        const major = isLabel(val);
        const isZero = Math.abs(val) < step / 2 && minVal < 0;
        const counted = opts.countTicks && i >= 1 && i <= opts.countTicks;
        const tickH = major ? 18 : 8;
        const col = counted ? '#f59e0b' : (isZero ? '#0f766e' : (major ? '#1e3a8a' : '#64748b'));
        const anim = counted ? ` class="demo-tick-count" style="animation-delay:${i * 0.28}s"` : '';
        ticksHtml += `<line x1="${x.toFixed(1)}" y1="${65 - tickH}" x2="${x.toFixed(1)}" y2="${65 + tickH}" stroke="${col}" stroke-width="${major || isZero || counted ? 3 : 1.8}"${anim} />`;
        if (major) {
            ticksHtml += `<text x="${x.toFixed(1)}" y="102" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#1e293b">${formatNumSv(val)}</text>`;
        }
    }

    let jumpArcHtml = '';
    if (highlightJumpTo !== null) {
        const targetX = xStart + ((highlightJumpTo - minVal) / span) * width;
        jumpArcHtml = `
            <defs>
                <marker id="dec-arr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                    <path d="M 0 1 L 7 4 L 0 7 z" fill="#0284c7" />
                </marker>
            </defs>
            <path d="M ${xStart} 56 Q ${((xStart + targetX) / 2).toFixed(1)} 10 ${(targetX - 4).toFixed(1)} 52" fill="none" stroke="#0284c7" stroke-width="3" marker-end="url(#dec-arr)" class="svg-arc-draw" />
        `;
    }

    const mx = xStart + Math.max(0, Math.min(1, (markerVal - minVal) / span)) * width;
    const markerHtml = opts.hideMarker ? '' : `
        <g transform="translate(${mx.toFixed(1)}, 65)" class="${interactive ? 'cursor-grab active:cursor-grabbing' : ''}">
            <g class="${opts.markerCls || ''}">
            <circle cx="0" cy="0" r="11" fill="#f59e0b" stroke="#78350f" stroke-width="3" />
            ${showMarkerLabel ? `
                <rect x="-24" y="-42" width="48" height="22" rx="8" fill="#1d4ed8" />
                <text x="0" y="-27" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="12" fill="#ffffff">${formatNumSv(markerVal)}</text>
            ` : `
                <rect x="-18" y="-42" width="36" height="22" rx="8" fill="#f43f5e" />
                <text x="0" y="-27" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#ffffff">?</text>
            `}
            </g>
        </g>
    `;

    return `
        <svg id="${interactive ? 'decimal-interactive-svg' : ''}" viewBox="0 0 400 115" class="w-full max-w-xl mx-auto select-none touch-none ${interactive ? 'cursor-pointer' : ''}">
            <line x1="${xStart}" y1="65" x2="${xEnd}" y2="65" stroke="#334155" stroke-width="4" stroke-linecap="round" />
            ${ticksHtml}
            ${jumpArcHtml}
            ${markerHtml}
        </svg>
    `;
}

export function renderMeasuringJugSVG(val, unit, litersRatio) {
    const fillRatio = Math.max(0.15, Math.min(0.92, litersRatio));
    const jugTop = 26, jugBot = 148, jugH = jugBot - jugTop;
    const waterH = Math.round(jugH * fillRatio);
    const waterY = jugBot - waterH;

    return `
        <svg width="240" height="175" viewBox="0 0 240 175" class="drop-shadow-xs">
            <path d="M 165 44 C 198 44, 198 118, 165 118" fill="none" stroke="#65a30d" stroke-width="8" stroke-linecap="round" />
            <rect x="64" y="${waterY}" width="100" height="${waterH}" rx="6" fill="#38bdf8" fill-opacity="0.45" />
            <line x1="64" y1="${waterY}" x2="164" y2="${waterY}" stroke="#0284c7" stroke-width="3" />
            <path d="M 55 24 L 64 148 Q 64 156 74 156 L 154 156 Q 164 156 164 148 L 170 24" fill="none" stroke="#365314" stroke-width="4" stroke-linecap="round" />
            <line x1="64" y1="50" x2="84" y2="50" stroke="#365314" stroke-width="2" />
            <line x1="64" y1="82" x2="90" y2="82" stroke="#365314" stroke-width="2.5" />
            <line x1="64" y1="115" x2="84" y2="115" stroke="#365314" stroke-width="2" />
            <rect x="76" y="88" width="76" height="28" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="2" />
            <text x="114" y="107" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#0c4a6e">${formatNumSv(val)} ${unit}</text>
        </svg>
    `;
}

export function renderKitchenScaleSVG(val, unit, emoji = '', label = '') {
    const objectHtml = emoji
        ? `<text x="120" y="52" text-anchor="middle" font-size="26">${emoji}</text>
           <text x="120" y="68" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="10.5" fill="#78350f">${label}</text>`
        : `<text x="120" y="53" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="15" fill="#78350f">${formatNumSv(val)} ${unit}</text>`;
    return `
        <svg width="240" height="175" viewBox="0 0 240 175" class="drop-shadow-xs">
            <rect x="78" y="24" width="84" height="48" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="3" />
            ${objectHtml}
            <rect x="56" y="74" width="128" height="8" rx="4" fill="#4d7c0f" />
            <rect x="110" y="82" width="20" height="22" fill="#65a30d" />
            <path d="M 48 162 L 66 104 L 174 104 L 192 162 Z" fill="#ecfccb" stroke="#4d7c0f" stroke-width="3.5" stroke-linejoin="round" />
            <rect x="78" y="120" width="84" height="28" rx="8" fill="#1e293b" />
            <text x="120" y="139" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#a3e635">${formatNumSv(val)} ${unit}</text>
        </svg>
    `;
}

export function buildUnitLadderSVGHTML(units, stepMuls, stepDivs, fromUnit, toUnit, isMul) {
    const fromIdx = units.indexOf(fromUnit);
    const toIdx = units.indexOf(toUnit);
    const minIdx = Math.min(fromIdx, toIdx);
    const maxIdx = Math.max(fromIdx, toIdx);

    let html = `<div class="flex flex-wrap items-center justify-center gap-1.5 my-2">`;
    units.forEach((u, idx) => {
        const isFrom = u === fromUnit;
        const isTo = u === toUnit;
        const isBetween = idx > minIdx && idx < maxIdx;
        const cls = isFrom
            ? 'bg-amber-400 text-amber-950 border-amber-600 scale-105 shadow-xs'
            : (isTo ? 'bg-lime-600 text-white border-lime-800 scale-105 shadow-xs'
            : (isBetween ? 'bg-sky-100 text-sky-900 border-sky-400' : 'bg-slate-100 text-slate-400 border-slate-200 opacity-65'));
        html += `<span class="px-3 py-1.5 rounded-xl border-2 font-display font-bold text-sm ${cls}" data-lstep="${idx}">${u}</span>`;
        if (idx < units.length - 1) {
            const active = idx >= minIdx && idx < maxIdx;
            const lbl = isMul ? `${stepMuls[idx]} →` : `← ${stepDivs[idx]}`;
            html += `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${active ? 'hint-arrow-nudge bg-lime-100 text-lime-950 border border-lime-400' : 'text-slate-400 opacity-50'}">${lbl}</span>`;
        }
    });
    html += `</div>`;
    return html;
}

/* =============================================================
   13. MODUL 10: KLOCKAN & TID + ÖVNINGSKLOCKA
============================================================== */
export function renderClockSVG(hours, minutes, size = 190, interactive = false, focus = null, opts = {}) {
    const cx = size / 2, cy = size / 2, r = size * 0.43;
    let ticksHtml = '';
    for (let t = 0; t < 60; t++) {
        const ang = (t / 60) * Math.PI * 2 - Math.PI / 2;
        const isMajor = t % 5 === 0;
        const rOuter = r * 0.96;
        const rInner = r * (isMajor ? 0.89 : 0.925);
        const x1 = cx + rInner * Math.cos(ang), y1 = cy + rInner * Math.sin(ang);
        const x2 = cx + rOuter * Math.cos(ang), y2 = cy + rOuter * Math.sin(ang);
        ticksHtml += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isMajor ? '#475569' : '#cbd5e1'}" stroke-width="${isMajor ? 2.2 : 1.2}" />`;
    }
    let numsHtml = '';
    for (let n = 1; n <= 12; n++) {
        const ang = (n / 12) * Math.PI * 2 - Math.PI / 2;
        const nx = cx + (r * 0.75) * Math.cos(ang);
        const ny = cy + (r * 0.75) * Math.sin(ang) + 5;
        numsHtml += `<text x="${nx.toFixed(1)}" y="${ny.toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${size * 0.085}" fill="#1e293b">${n}</text>`;
    }

    const minAngle = (minutes / 60) * Math.PI * 2 - Math.PI / 2;
    const hourAngle = (((hours % 12) + minutes / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    const hourDeg = (((hours % 12) + minutes / 60) / 12) * 360;
    const minDeg = (minutes / 60) * 360;

    const hx = cx + (r * 0.5) * Math.cos(hourAngle);
    const hy = cy + (r * 0.5) * Math.sin(hourAngle);
    const mx = cx + (r * 0.74) * Math.cos(minAngle);
    const my = cy + (r * 0.74) * Math.sin(minAngle);

    // "Räkna fem i taget"-märken utanför siffrorna (5, 10, 15 … upp till
    // aktuell minut) – visas i demon där minutvisaren förklaras.
    let minCountsHtml = '';
    if (opts.allMinCounts) {
        // samtliga minutmarkeringar 5–60 (00 vid tolv) i minutvisarens blå
        // utanför den lila ringen (r+6), med vit kontur så de alltid syns
        for (let t = 5; t <= 60; t += 5) {
            const ang = (t / 60) * Math.PI * 2 - Math.PI / 2;
            const lx = cx + (r * 1.15) * Math.cos(ang);
            const ly = cy + (r * 1.15) * Math.sin(ang) + size * 0.02;
            const lbl = t === 60 ? '00' : t;
            minCountsHtml += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${size * 0.068}" fill="#0284c7" stroke="#ffffff" stroke-width="3.5" paint-order="stroke">${lbl}</text>`;
        }
    } else if (opts.minCounts) {
        for (let t = 5; t <= minutes; t += 5) {
            const ang = (t / 60) * Math.PI * 2 - Math.PI / 2;
            const lx = cx + (r * 1.15) * Math.cos(ang);
            const ly = cy + (r * 1.15) * Math.sin(ang) + size * 0.02;
            minCountsHtml += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${size * 0.068}" fill="#0284c7" stroke="#ffffff" stroke-width="3.5" paint-order="stroke" class="demo-tick-count" style="animation-delay:${t * 0.055}s">${t}</text>`;
        }
    }

    // Etikett-taggar vid visartippen ("timmar"/"minuter") i demon.
    const handLabel = (x, y, text, color, w) => `
        <g class="demo-pop">
            <rect x="${(x - w / 2).toFixed(1)}" y="${(y - size * 0.042).toFixed(1)}" width="${w}" height="${size * 0.084}" rx="${size * 0.04}" fill="#ffffff" stroke="${color}" stroke-width="2" opacity="0.95" />
            <text x="${x.toFixed(1)}" y="${(y + size * 0.02).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="${size * 0.052}" fill="${color}">${text}</text>
        </g>`;
    // Etiketten placeras utanför urtavlan, rakt ut i visarens riktning –
    // innanför tavlan kolliderar den alltid med sifferringen.
    const labelAt = (angle, text, color, w) => {
        const rad = r + size * 0.13;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        return handLabel(cx + px, cy + py, text, color, w);
    };
    const handLabelsHtml = !interactive && opts.handLabels
        ? (focus === 'hour' ? labelAt(hourAngle, 'timmar', '#e11d48', size * 0.27) : '') +
          (focus === 'min' ? labelAt(minAngle, 'minuter', '#0284c7', size * 0.30) : '')
        : '';

    // Spökvisare för tidmätningen: starttiden står kvar som grå streckade
    // visare medan eleven drar de riktiga framåt/bakåt.
    let ghostHtml = '';
    if (interactive && opts.ghost) {
        const gMinAngle = (opts.ghost.m / 60) * Math.PI * 2 - Math.PI / 2;
        const gHourAngle = (((opts.ghost.h % 12) + opts.ghost.m / 60) / 12) * Math.PI * 2 - Math.PI / 2;
        const ghx = cx + (r * 0.5) * Math.cos(gHourAngle), ghy = cy + (r * 0.5) * Math.sin(gHourAngle);
        const gmx = cx + (r * 0.74) * Math.cos(gMinAngle), gmy = cy + (r * 0.74) * Math.sin(gMinAngle);
        const dash = `${(size * 0.022).toFixed(1)} ${(size * 0.018).toFixed(1)}`;
        ghostHtml = `
            <line x1="${cx}" y1="${cy}" x2="${ghx.toFixed(1)}" y2="${ghy.toFixed(1)}" stroke="#94a3b8" stroke-width="${size * 0.036}" stroke-linecap="round" opacity="0.6" stroke-dasharray="${dash}" />
            <line x1="${cx}" y1="${cy}" x2="${gmx.toFixed(1)}" y2="${gmy.toFixed(1)}" stroke="#94a3b8" stroke-width="${size * 0.024}" stroke-linecap="round" opacity="0.6" stroke-dasharray="${dash}" />`;
    }

    return `
        <svg id="${interactive ? 'sandbox-clock-svg' : ''}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="drop-shadow-sm ${interactive ? 'cursor-pointer' : ''}"${(opts.handLabels || opts.allMinCounts || opts.minCounts) ? ' style="overflow:visible"' : ''}>
            <circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="#7c3aed" />
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" />
            ${ticksHtml}
            ${numsHtml}
            ${minCountsHtml}
            ${ghostHtml}
            ${interactive ? `
            <line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#e11d48" stroke-width="${size * 0.036}" stroke-linecap="round" opacity="${focus === 'min' ? 0.25 : 1}" />
            <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="10" fill="#e11d48" fill-opacity="0.35" />
            <line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#0284c7" stroke-width="${size * 0.024}" stroke-linecap="round" opacity="${focus === 'hour' ? 0.25 : 1}" />
            <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="10" fill="#0284c7" fill-opacity="0.35" />
            ` : `
            <g class="clock-hand clock-hand-hour${focus === 'hour' ? ' demo-spot-svg' : ''}" style="--hand-rot:${hourDeg.toFixed(1)}deg; ${opts.noSweep ? `transform: rotate(${hourDeg.toFixed(1)}deg); animation: ${focus === 'hour' ? 'demoSpotSvg 1.5s ease-in-out infinite' : 'none'};` : 'animation-delay:0.05s'}" opacity="${focus === 'min' ? 0.22 : 1}">
                <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${(cy - r * 0.5).toFixed(1)}" stroke="#e11d48" stroke-width="${size * 0.036}" stroke-linecap="round" />
            </g>
            <g class="clock-hand${focus === 'min' ? ' demo-spot-svg' : ''}" style="--hand-rot:${minDeg.toFixed(1)}deg; ${opts.noSweep ? `transform: rotate(${minDeg.toFixed(1)}deg); animation: ${focus === 'min' ? 'demoSpotSvg 1.5s ease-in-out infinite' : 'none'};` : 'animation-delay:0.18s'}" opacity="${focus === 'hour' ? 0.22 : 1}">
                <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${(cy - r * 0.74).toFixed(1)}" stroke="#0284c7" stroke-width="${size * 0.024}" stroke-linecap="round" />
            </g>
            `}
            <circle cx="${cx}" cy="${cy}" r="${size * 0.032}" fill="#0f172a" />
            ${handLabelsHtml}
        </svg>
    `;
}


// Cirkeldiagram: sektorer proportionella mot values, legend till höger.
// opts.fracLabels: visa bråketiketter i sektorerna (t.ex. "1/2")
export function renderPieChartSVG(items, opts = {}) {
    const size = opts.size || 200;
    const cx = 105, cy = 105, r = 88;
    const total = items.reduce((s, it) => s + it.val, 0);
    const colors = ['#f43f5e', '#0284c7', '#f59e0b', '#10b981', '#a78bfa'];
    const stagger = opts.stagger;
    let slices = '';
    let a0 = -Math.PI / 2;
    items.forEach((it, i) => {
        const frac = it.val / total;
        const a1 = a0 + frac * Math.PI * 2;
        // tårtbitarna växer ut från centrum en i taget om stagger
        const x1 = cx + r * Math.cos(a0), y1 = cy + r * Math.sin(a0);
        const x2 = cx + r * Math.cos(a1), y2 = cy + r * Math.sin(a1);
        const large = frac > 0.5 ? 1 : 0;
        const cls = stagger ? 'demo-slice' : '';
        const dl = stagger ? ` style="animation-delay:${i * 300}ms"` : '';
        const dim = opts.dimExcept !== undefined && opts.dimExcept !== i ? ' opacity="0.3"' : '';
        slices += `<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${colors[i % colors.length]}" stroke="#fff" stroke-width="2.5" class="${cls}"${dl}${dim}/>`;
        if (opts.fracLabels && frac >= 0.1) {
            const am = (a0 + a1) / 2;
            const tx = cx + r * 0.6 * Math.cos(am), ty = cy + r * 0.6 * Math.sin(am);
            slices += `<text x="${tx.toFixed(1)}" y="${(ty + 5).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="#ffffff" stroke="rgba(0,0,0,0.25)" stroke-width="2.5" paint-order="stroke">${it.fracLabel}</text>`;
        }
        a0 = a1;
    });
    const legend = items.map((it, i) =>
        `<div class="flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded-sm inline-block" style="background:${colors[i % colors.length]}"></span><span class="text-xs font-bold text-slate-700">${it.icon} ${it.label}</span></div>`
    ).join('');
    return `<div class="flex items-center justify-center gap-4 flex-wrap">
        <svg viewBox="0 0 210 210" style="overflow:visible;width:min(280px,100%);height:auto"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#f1f5f9"/>${slices}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#334155" stroke-width="2"/></svg>
        <div class="flex flex-col gap-1.5">${legend}</div>
    </div>`;
}

// Linjediagram: punkter över tid (x-etiketter under), y-skala till vänster.
// points: [{label, val, icon?}] — opts: {highlightIdx, highlightPair:[a,b], negOk}
export function renderLineChartSVG(title, points, opts = {}) {
    const W = 380, H = 210;
    const chartLeft = 46, chartRight = W - 14, chartTop = 32, chartBot = H - 42;
    const chartH = chartBot - chartTop, chartW = chartRight - chartLeft;
    const vals = points.map(p => p.val);
    let yMin = Math.min(0, ...vals), yMax = Math.max(...vals);
    if (yMax === yMin) yMax = yMin + 1;
    const step = (yMax - yMin) > 20 ? 10 : (yMax - yMin) > 8 ? 5 : 2;
    yMin = Math.floor(yMin / step) * step;
    yMax = Math.ceil(yMax / step) * step;
    const py = v => chartBot - ((v - yMin) / (yMax - yMin)) * chartH;
    const px = i => chartLeft + (i / (points.length - 1)) * chartW;

    let grid = '';
    for (let v = yMin; v <= yMax; v += step) {
        const y = py(v);
        grid += `<line x1="${chartLeft}" y1="${y.toFixed(1)}" x2="${chartRight}" y2="${y.toFixed(1)}" stroke="${v === 0 ? '#94a3b8' : '#e2e8f0'}" stroke-width="${v === 0 ? 2 : 1.3}" ${v === 0 ? 'stroke-dasharray="6 4"' : ''}/>`;
        grid += `<text x="${chartLeft - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="Fredoka" font-weight="700" font-size="11" fill="#475569">${String(v).replace('-', '−')}</text>`;
    }
    // linjen — kan ritas ut segmentvis med stagger i demon
    let linePath = '';
    for (let i = 0; i < points.length; i++) {
        linePath += `${i === 0 ? 'M' : 'L'} ${px(i).toFixed(1)} ${py(points[i].val).toFixed(1)} `;
    }
    const pts = points.map((p, i) => {
        const hl = opts.highlightIdx === i || (opts.highlightPair && opts.highlightPair.includes(i));
        const cls = opts.stagger ? 'demo-pop' : '';
        const dl = opts.stagger ? ` style="animation-delay:${i * 150 + 400}ms"` : '';
        return `<g class="${cls}"${dl}>
            <circle cx="${px(i).toFixed(1)}" cy="${py(p.val).toFixed(1)}" r="${hl ? 7 : 4.5}" fill="${hl ? '#e11d48' : '#0284c7'}" stroke="#fff" stroke-width="2"/>
            ${hl ? `<text x="${px(i).toFixed(1)}" y="${(py(p.val) - 12).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#e11d48" stroke="#fff" stroke-width="3" paint-order="stroke">${String(p.val).replace('-', '−')}°</text>` : ''}
        </g>`;
    }).join('');
    const xlabels = points.map((p, i) =>
        `<text x="${px(i).toFixed(1)}" y="${(chartBot + 17).toFixed(1)}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11.5" fill="#334155">${p.label}</text>`
    ).join('');
    // streckade hjälplinjer från en highlightpunkt till axlarna
    let guides = '';
    if (opts.guideIdx !== undefined) {
        const i = opts.guideIdx, p = points[i];
        guides = `<line x1="${px(i).toFixed(1)}" y1="${py(p.val).toFixed(1)}" x2="${px(i).toFixed(1)}" y2="${chartBot}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5 4" class="demo-pop"/>
                  <line x1="${px(i).toFixed(1)}" y1="${py(p.val).toFixed(1)}" x2="${chartLeft}" y2="${py(p.val).toFixed(1)}" stroke="#0284c7" stroke-width="2" stroke-dasharray="5 4" class="demo-pop" style="animation-delay:300ms"/>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" style="overflow:visible;width:min(560px,100%);height:auto">
        <text x="${(W / 2).toFixed(0)}" y="16" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#334155">${title}</text>
        ${grid}
        ${guides}
        <path d="${linePath}" fill="none" stroke="#0284c7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="${opts.stagger ? 'demo-pop' : ''}"/>
        ${pts}${xlabels}
    </svg>`;
}

/* ---------- Linjediagram med FLERA linjer ----------
   series: [{ name, color, rate, start }] — linjära samband y = start + rate*x.
   x = 0..xMax (heltal, t.ex. dagar). Legend + valfria guide-markeringar. */
export function renderMultiLineSVG(title, xMax, series, opts = {}) {
    const W = 400, H = 268;
    const chartLeft = 46, chartRight = W - 16, chartTop = 34, chartBot = H - 62;
    const chartH = chartBot - chartTop, chartW = chartRight - chartLeft;
    const yMax = Math.max(...series.map(sr => sr.start + sr.rate * xMax));
    const step = yMax > 200 ? 50 : yMax > 100 ? 25 : yMax > 50 ? 10 : 5;
    const yTop = Math.ceil(yMax / step) * step;
    const px = x => chartLeft + (x / xMax) * chartW;
    const py = y => chartBot - (y / yTop) * chartH;

    let grid = '';
    for (let v = 0; v <= yTop; v += step) {
        grid += `<line x1="${chartLeft}" y1="${py(v).toFixed(1)}" x2="${chartRight}" y2="${py(v).toFixed(1)}" stroke="#e2e8f0" stroke-width="1.2"/>`;
        grid += `<text x="${chartLeft - 7}" y="${(py(v) + 4).toFixed(1)}" text-anchor="end" font-family="Fredoka" font-weight="700" font-size="11" fill="#475569">${v}</text>`;
    }
    let xlab = '';
    for (let x = 0; x <= xMax; x++) {
        xlab += `<line x1="${px(x).toFixed(1)}" y1="${chartTop}" x2="${px(x).toFixed(1)}" y2="${chartBot}" stroke="#f1f5f9" stroke-width="1"/>`;
        xlab += `<text x="${px(x).toFixed(1)}" y="${(chartBot + 17).toFixed(1)}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11.5" fill="#334155">${x}</text>`;
    }

    const lines = series.map((sr) => {
        let path = '';
        for (let x = 0; x <= xMax; x++) {
            path += `${x === 0 ? 'M' : 'L'} ${px(x).toFixed(1)} ${py(sr.start + sr.rate * x).toFixed(1)} `;
        }
        const dots = [];
        for (let x = 0; x <= xMax; x++) {
            const y = sr.start + sr.rate * x;
            dots.push(`<circle cx="${px(x).toFixed(1)}" cy="${py(y).toFixed(1)}" r="4" fill="${sr.color}" stroke="#fff" stroke-width="1.5"/>`);
        }
        return `<path d="${path}" fill="none" stroke="${sr.color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>${dots.join('')}`;
    }).join('');

    // legend under grafen — kan aldrig kollidera med varken titel eller linjer
    const legW = series.map(sr => 30 + sr.name.length * 7);
    const legTotal = legW.reduce((a, b) => a + b, 0) + (series.length - 1) * 18;
    let legX = (W - legTotal) / 2;
    const legend = series.map((sr, i) => {
        const g = `<g transform="translate(${legX.toFixed(0)}, ${H - 18})">
            <line x1="0" y1="0" x2="16" y2="0" stroke="${sr.color}" stroke-width="3.5" stroke-linecap="round"/>
            <circle cx="8" cy="0" r="3" fill="${sr.color}" stroke="#fff" stroke-width="1"/>
            <text x="21" y="4" font-family="Nunito" font-weight="800" font-size="11.5" fill="#334155">${sr.name}</text>
        </g>`;
        legX += legW[i] + 18;
        return g;
    }).join('');

    // guides: streckade linjer från en punkt till axlarna (x + serie)
    let guides = '';
    if (opts.guideX !== undefined) {
        const sr = series[opts.guideSeries || 0];
        const x = opts.guideX, y = sr.start + sr.rate * x;
        guides = `<line x1="${px(x).toFixed(1)}" y1="${py(y).toFixed(1)}" x2="${px(x).toFixed(1)}" y2="${chartBot}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5 4"/>
                  <line x1="${px(x).toFixed(1)}" y1="${py(y).toFixed(1)}" x2="${chartLeft}" y2="${py(y).toFixed(1)}" stroke="#0284c7" stroke-width="2" stroke-dasharray="5 4"/>
                  <circle cx="${px(x).toFixed(1)}" cy="${py(y).toFixed(1)}" r="7" fill="none" stroke="#e11d48" stroke-width="2.5"/>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" style="overflow:visible;width:min(560px,100%);height:auto">
        <text x="${(W / 2).toFixed(0)}" y="16" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#334155">${title}</text>
        ${grid}${xlab}
        <line x1="${chartLeft}" y1="${chartBot}" x2="${chartRight}" y2="${chartBot}" stroke="#475569" stroke-width="2"/>
        <line x1="${chartLeft}" y1="${chartTop}" x2="${chartLeft}" y2="${chartBot}" stroke="#475569" stroke-width="2"/>
        ${lines}${legend}${guides}
        ${opts.xCaption ? `<text x="${((chartLeft + chartRight) / 2).toFixed(0)}" y="${H - 4}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="10.5" fill="#64748b">${opts.xCaption}</text>` : ''}
    </svg>`;
}

export function renderBarChartSVG(title, items, highlightIndices = [], showCompareBracket = false, opts = {}) {
    const maxVal = Math.max(...items.map(i => i.val));
    const step = maxVal > 20 ? 10 : (maxVal > 10 ? 5 : 2);
    const yMax = Math.ceil((maxVal + 1) / step) * step;
    const chartLeft = 48, chartRight = 365, chartTop = 34, chartBot = 155;
    const chartH = chartBot - chartTop;
    const chartW = chartRight - chartLeft;

    let gridHtml = '';
    for (let v = 0; v <= yMax; v += step) {
        const y = chartBot - (v / yMax) * chartH;
        gridHtml += `<line x1="${chartLeft}" y1="${y.toFixed(1)}" x2="${chartRight}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1.5" />`;
        gridHtml += `<text x="${chartLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-family="Fredoka" font-weight="700" font-size="12" fill="#475569">${v}</text>`;
    }

    const slotW = chartW / items.length;
    const barW = Math.min(48, slotW * 0.62);
    const colors = ['#f43f5e', '#f59e0b', '#10b981', '#0284c7'];

    let barsHtml = '';
    let guideHtml = '';

    items.forEach((it, idx) => {
        const barH = (it.val / yMax) * chartH;
        const bx = chartLeft + idx * slotW + (slotW - barW) / 2;
        const by = chartBot - barH;
        const isHl = highlightIndices.includes(idx);
        const opacity = highlightIndices.length > 0 && !isHl ? '0.35' : '1';

        barsHtml += `
            <g opacity="${opacity}">
                <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="8" fill="${colors[idx % colors.length]}" />
                ${opts.hideValues ? '' : `<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 6).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#0f172a">${it.val}</text>`}
                <text x="${(bx + barW / 2).toFixed(1)}" y="${chartBot + 18}" text-anchor="middle" font-size="15">${it.icon}</text>
                <text x="${(bx + barW / 2).toFixed(1)}" y="${chartBot + 33}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11" fill="#334155">${it.label}</text>
            </g>
        `;

        if (isHl) {
            guideHtml += `<line x1="${chartLeft}" y1="${by.toFixed(1)}" x2="${(bx + barW / 2).toFixed(1)}" y2="${by.toFixed(1)}" stroke="#7c3aed" stroke-width="2.5" stroke-dasharray="5 4" class="svg-arc-draw" />`;
        }
    });

    if (showCompareBracket && highlightIndices.length === 2) {
        const i1 = highlightIndices[0], i2 = highlightIndices[1];
        const y1 = chartBot - (items[i1].val / yMax) * chartH;
        const y2 = chartBot - (items[i2].val / yMax) * chartH;
        const yTop = Math.min(y1, y2), yLow = Math.max(y1, y2);
        const diff = Math.abs(items[i1].val - items[i2].val);
        guideHtml += `
            <line x1="350" y1="${yTop.toFixed(1)}" x2="350" y2="${yLow.toFixed(1)}" stroke="#e11d48" stroke-width="3.5" />
            <rect x="316" y="${((yTop + yLow) / 2 - 11).toFixed(1)}" width="66" height="22" rx="8" fill="#ffe4e6" stroke="#e11d48" stroke-width="1.5" />
            <text x="349" y="${((yTop + yLow) / 2 + 4).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="11" fill="#9f1239">Skillnad: ${diff}</text>
        `;
    }

    return `
        <svg viewBox="0 0 390 198" class="w-full max-w-xl mx-auto bg-purple-50/40 rounded-2xl border border-purple-200 p-1">
            <text x="195" y="18" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="14" fill="#3b0764">${title}</text>
            ${gridHtml}
            <line x1="${chartLeft}" y1="${chartTop}" x2="${chartLeft}" y2="${chartBot}" stroke="#334155" stroke-width="2.5" />
            <line x1="${chartLeft}" y1="${chartBot}" x2="${chartRight}" y2="${chartBot}" stroke="#334155" stroke-width="2.5" />
            ${barsHtml}
            ${guideHtml}
        </svg>
    `;
}

export function renderMeanLevelingSVG(nums, labels, meanVal) {
    const maxVal = Math.max(...nums, meanVal) + 1;
    const chartLeft = 36, chartRight = 354, chartTop = 26, chartBot = 135;
    const chartH = chartBot - chartTop;
    const slotW = (chartRight - chartLeft) / nums.length;
    const barW = Math.min(44, slotW * 0.58);
    const colors = ['#fb7185', '#f59e0b', '#38bdf8', '#34d399', '#a78bfa'];
    const meanY = chartBot - (meanVal / maxVal) * chartH;

    let barsHtml = nums.map((v, idx) => {
        const barH = (v / maxVal) * chartH;
        const bx = chartLeft + idx * slotW + (slotW - barW) / 2;
        const by = chartBot - barH;
        return `
            <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="8" fill="${colors[idx % colors.length]}" />
            <text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 6).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="13" fill="#0f172a">${formatNumSv(v)}</text>
            <text x="${(bx + barW / 2).toFixed(1)}" y="${chartBot + 17}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11" fill="#475569">${labels[idx]}</text>
        `;
    }).join('');

    return `
        <svg viewBox="0 0 390 165" class="w-full max-w-md mx-auto bg-rose-50/40 rounded-2xl border border-rose-200 p-1 my-2">
            <line x1="${chartLeft}" y1="${chartBot}" x2="${chartRight}" y2="${chartBot}" stroke="#334155" stroke-width="2.5" />
            ${barsHtml}
            <line x1="${chartLeft - 6}" y1="${meanY.toFixed(1)}" x2="${chartRight + 6}" y2="${meanY.toFixed(1)}" stroke="#059669" stroke-width="3" stroke-dasharray="6 4" class="svg-arc-draw" />
            <rect x="115" y="${Math.max(4, meanY - 24).toFixed(1)}" width="160" height="20" rx="8" fill="#d1fae5" stroke="#059669" stroke-width="1.5" />
            <text x="195" y="${Math.max(18, meanY - 10).toFixed(1)}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="11" fill="#065f46">Utjämnad nivå = ${formatNumSv(meanVal)}</text>
        </svg>
    `;
}


// Generisk pekarbaserad drag-sortering: barnen i raden dras till nya
// positioner, övriga glider undan med FLIP-animation. touch-action:none
// krävs för att draget inte ska fastna i sid-scrollen på surfplattor.
// locked() = true låser interaktionen (t.ex. efter rätt svar),
// clearMarking = css-selector vars klasser tas bort vid nytt drag.
export function enableDragSort(row, opts = {}) {
    if (!row) return;
    row.querySelectorAll('.np6-drag-card').forEach(card => {
        card.addEventListener('pointerdown', ev => {
            if (opts.locked && opts.locked()) return;
            ev.preventDefault();
            if (opts.clearMarking) row.querySelectorAll(opts.clearMarking).forEach(c => c.classList.remove('np6-slot-ok', 'np6-slot-bad'));
            const move = e => dragMove(e);
            const up = e => {
                document.removeEventListener('pointermove', move);
                document.removeEventListener('pointerup', up);
                document.removeEventListener('pointercancel', up);
                dragEnd();
            };
            document.addEventListener('pointermove', move);
            document.addEventListener('pointerup', up);
            document.addEventListener('pointercancel', up);
            beginDrag(ev);
        });
    });

    let drag = null;

    function beginDrag(ev) {
        const card = ev.currentTarget;
        const rect = card.getBoundingClientRect();
        drag = { card, grabX: ev.clientX - rect.left, grabY: ev.clientY - rect.top };
        card.classList.add('np6-dragging');
        positionCard(ev);
    }

    function positionCard(ev) {
        const rowRect = row.getBoundingClientRect();
        const x = ev.clientX - rowRect.left - drag.grabX;
        const y = ev.clientY - rowRect.top - drag.grabY;
        drag.card.style.transform = `translate(${x - drag.card.offsetLeft}px, ${y - drag.card.offsetTop}px)`;
    }

    function dragMove(ev) {
        if (!drag) return;
        positionCard(ev);
        const cards = [...row.querySelectorAll('.np6-drag-card')];
        const rowRect = row.getBoundingClientRect();
        const pointerX = ev.clientX - rowRect.left;
        const others = cards.filter(c => c !== drag.card);
        let target = 0;
        for (const c of others) {
            if (pointerX > c.offsetLeft + c.offsetWidth / 2) target++;
        }
        const curIdx = cards.indexOf(drag.card);
        if (target !== curIdx) {
            const before = new Map(others.map(c => [c, c.getBoundingClientRect()]));
            row.insertBefore(drag.card, others[target] || null);
            others.forEach(c => {
                const b = before.get(c), a = c.getBoundingClientRect();
                const dx = b.left - a.left;
                if (dx) {
                    c.style.transition = 'none';
                    c.style.transform = `translateX(${dx}px)`;
                    void c.offsetWidth;
                    c.style.transition = 'transform .22s cubic-bezier(0.3, 1.3, 0.5, 1)';
                    c.style.transform = '';
                }
            });
            positionCard(ev);
        }
    }

    function dragEnd() {
        if (!drag) return;
        const card = drag.card;
        drag = null;
        card.classList.remove('np6-dragging');
        card.classList.add('np6-snapping');
        void card.offsetWidth;
        card.style.transform = '';
        setTimeout(() => card.classList.remove('np6-snapping'), 260);
    }
}
