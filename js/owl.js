/* =============================================================
   UGGLAN OLLE — SVG-komponent med accessoarlager
   owlSVG(equipped) → svg-sträng. equipped = {hat, glasses, neck, cape, aura}
============================================================== */

function hatSVG(id) {
    switch (id) {
        case 'hat-party': return `
            <polygon points="60,4 43,34 77,34" fill="#ec4899"/>
            <polygon points="60,4 51,20 69,20" fill="#f9a8d4" opacity="0.85"/>
            <circle cx="60" cy="5" r="5.5" fill="#fde047"/>
            <rect x="41" y="31" width="38" height="5" rx="2.5" fill="#db2777"/>`;
        case 'hat-wizard': return `
            <polygon points="60,0 38,30 82,30" fill="#7c3aed"/>
            <polygon points="60,0 47,18 62,16" fill="#8b5cf6" opacity="0.9"/>
            <ellipse cx="60" cy="31" rx="36" ry="7" fill="#5b21b6"/>
            <circle cx="55" cy="14" r="2" fill="#fde047"/><circle cx="64" cy="22" r="1.6" fill="#fde047"/><circle cx="52" cy="24" r="1.4" fill="#fde047"/>`;
        case 'hat-crown': return `
            <polygon points="34,32 34,16 44,24 52,10 60,22 68,10 76,24 86,16 86,32" fill="#fbbf24"/>
            <rect x="34" y="28" width="52" height="7" rx="2" fill="#f59e0b"/>
            <circle cx="52" cy="27" r="2.5" fill="#ef4444"/><circle cx="68" cy="27" r="2.5" fill="#3b82f6"/><circle cx="60" cy="18" r="2" fill="#ef4444"/>`;
        case 'hat-grad': return `
            <rect x="47" y="18" width="26" height="14" rx="3" fill="#1e293b"/>
            <polygon points="60,4 96,16 60,28 24,16" fill="#334155"/>
            <line x1="90" y1="18" x2="90" y2="38" stroke="#f59e0b" stroke-width="2.5"/>
            <circle cx="90" cy="40" r="3.5" fill="#f59e0b"/>`;
        case 'hat-astro': return `
            <circle cx="60" cy="55" r="40" fill="#bae6fd" opacity="0.2"/>
            <circle cx="60" cy="55" r="40" fill="none" stroke="#e0f2fe" stroke-width="5"/>
            <circle cx="60" cy="55" r="34" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.65"/>
            <path d="M 38 32 Q 48 20 64 18" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
            <rect x="45" y="12" width="30" height="9" rx="4.5" fill="#e2e8f0"/>
            <line x1="60" y1="12" x2="60" y2="4" stroke="#94a3b8" stroke-width="2.5"/>
            <circle cx="60" cy="4" r="3.5" fill="#f43f5e"/>
            <circle cx="26" cy="59" r="4" fill="#e2e8f0"/><circle cx="94" cy="59" r="4" fill="#e2e8f0"/>`;
        case 'hat-viking': return `
            <path d="M 39 29 C 23 23 14 12 11 2 C 27 6 41 15 48 26 Z" fill="#fef3c7" stroke="#d6b47b" stroke-width="1.5"/>
            <path d="M 81 29 C 97 23 106 12 109 2 C 93 6 79 15 72 26 Z" fill="#fef3c7" stroke="#d6b47b" stroke-width="1.5"/>
            <path d="M 34 34 Q 60 9 86 34 L 82 41 Q 60 31 38 41 Z" fill="#94a3b8" stroke="#475569" stroke-width="2"/>
            <rect x="57" y="22" width="6" height="20" rx="3" fill="#64748b"/>
            <circle cx="45" cy="31" r="2.5" fill="#f8fafc"/><circle cx="60" cy="25" r="2.5" fill="#f8fafc"/><circle cx="75" cy="31" r="2.5" fill="#f8fafc"/>`;
        default: return '';
    }
}

function glassesSVG(id) {
    switch (id) {
        case 'glasses-round': return `
            <circle cx="45" cy="50" r="14" fill="none" stroke="#334155" stroke-width="3"/>
            <circle cx="75" cy="50" r="14" fill="none" stroke="#334155" stroke-width="3"/>
            <line x1="59" y1="48" x2="61" y2="48" stroke="#334155" stroke-width="3"/>
            <line x1="31" y1="46" x2="22" y2="42" stroke="#334155" stroke-width="3"/>
            <line x1="89" y1="46" x2="98" y2="42" stroke="#334155" stroke-width="3"/>`;
        case 'glasses-star': {
            const star = (cx, cy) => {
                let pts = '';
                for (let i = 0; i < 10; i++) {
                    const r = i % 2 === 0 ? 15 : 6.5;
                    const a = -Math.PI / 2 + i * Math.PI / 5;
                    pts += `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} `;
                }
                return `<polygon points="${pts.trim()}" fill="#fbbf24" stroke="#d97706" stroke-width="1.5"/>`;
            };
            return star(45, 50) + star(75, 50) + `<line x1="58" y1="46" x2="62" y2="46" stroke="#d97706" stroke-width="3"/>`;
        }
        default: return '';
    }
}

function neckSVG(id) {
    switch (id) {
        case 'neck-bowtie': return `
            <polygon points="60,88 44,80 44,96" fill="#ef4444"/>
            <polygon points="60,88 76,80 76,96" fill="#ef4444"/>
            <circle cx="60" cy="88" r="4.5" fill="#b91c1c"/>`;
        case 'neck-scarf': return `
            <path d="M 30 76 Q 60 90 90 76 L 90 86 Q 60 100 30 86 Z" fill="#dc2626"/>
            <path d="M 42 81 L 48 84 L 48 91 L 42 88 Z" fill="#fca5a5"/>
            <path d="M 66 85 Q 72 100 68 112 L 58 112 Q 62 99 56 87 Z" fill="#dc2626"/>
            <rect x="58" y="108" width="10" height="5" rx="2" fill="#fca5a5"/>`;
        case 'neck-medal': return `
            <polygon points="52,74 60,90 68,74 74,78 64,96 56,96 46,78" fill="#dc2626"/>
            <circle cx="60" cy="97" r="8.5" fill="#fbbf24" stroke="#d97706" stroke-width="2"/>
            <text x="60" y="101" text-anchor="middle" font-size="10" font-weight="bold" fill="#92400e">★</text>`;
        default: return '';
    }
}

function starPolygon(cx, cy, outer, inner, cls = '') {
    let pts = '';
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outer : inner;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        pts += `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} `;
    }
    return `<polygon class="${cls}" points="${pts.trim()}"/>`;
}

function auraSVG(id) {
    switch (id) {
        case 'aura-sparkle': return `<g class="owl-aura" fill="#fde047">
            ${starPolygon(14, 36, 5, 2.2, 'owl-twinkle tw1')}
            ${starPolygon(106, 35, 5.5, 2.4, 'owl-twinkle tw2')}
            ${starPolygon(18, 82, 4.5, 2, 'owl-twinkle tw3')}
            ${starPolygon(103, 83, 4.5, 2, 'owl-twinkle tw1')}
            ${starPolygon(60, 8, 4, 1.8, 'owl-twinkle tw2')}
            <circle class="owl-twinkle tw3" cx="28" cy="18" r="2.3"/>
            <circle class="owl-twinkle tw1" cx="94" cy="17" r="2.3"/>
        </g>`;
        case 'aura-rainbow': return `<g class="owl-aura owl-aura-pulse" fill="none" stroke-linecap="round">
            <circle cx="60" cy="66" r="57" stroke="#f87171" stroke-width="3.2" opacity="0.72"/>
            <circle cx="60" cy="66" r="53" stroke="#fbbf24" stroke-width="3.2" opacity="0.72"/>
            <circle cx="60" cy="66" r="49" stroke="#34d399" stroke-width="3.2" opacity="0.72"/>
            <circle cx="60" cy="66" r="45" stroke="#38bdf8" stroke-width="3.2" opacity="0.72"/>
            <circle cx="60" cy="66" r="41" stroke="#a78bfa" stroke-width="3.2" opacity="0.72"/>
        </g>`;
        case 'aura-lightning': return `<g class="owl-aura owl-lightning-flicker" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M 14 25 L 26 48 L 18 48 L 31 78" stroke="#67e8f9" stroke-width="7" opacity="0.32"/>
            <path d="M 106 25 L 94 48 L 102 48 L 89 78" stroke="#67e8f9" stroke-width="7" opacity="0.32"/>
            <path d="M 14 25 L 26 48 L 18 48 L 31 78" stroke="#fde047" stroke-width="2.8"/>
            <path d="M 106 25 L 94 48 L 102 48 L 89 78" stroke="#fde047" stroke-width="2.8"/>
            <path d="M 50 5 L 60 16 L 55 16 L 68 31" stroke="#fde047" stroke-width="2.4" opacity="0.9"/>
        </g>`;
        default: return '';
    }
}

function capeSVG(id) {
    switch (id) {
        case 'cape-hero': return `<g>
            <path d="M 43 43 C 30 59 23 86 16 118 L 104 118 C 97 86 90 59 77 43 Q 60 56 43 43 Z" fill="#dc2626"/>
            <path d="M 42 48 C 34 67 30 91 26 116 L 45 116 C 42 91 43 68 49 50 Z" fill="#991b1b" opacity="0.55"/>
            <path d="M 78 48 C 86 67 90 91 94 116 L 75 116 C 78 91 77 68 71 50 Z" fill="#f87171" opacity="0.42"/>
            <path d="M 42 42 Q 60 55 78 42 L 73 52 Q 60 61 47 52 Z" fill="#fbbf24"/>
        </g>`;
        case 'cape-jetpack': return `<g>
            <rect x="7" y="52" width="17" height="37" rx="7" fill="#64748b" stroke="#334155" stroke-width="2"/>
            <rect x="96" y="52" width="17" height="37" rx="7" fill="#64748b" stroke="#334155" stroke-width="2"/>
            <rect x="11" y="57" width="9" height="17" rx="4" fill="#38bdf8" opacity="0.85"/>
            <rect x="100" y="57" width="9" height="17" rx="4" fill="#38bdf8" opacity="0.85"/>
            <path d="M 23 57 Q 37 47 47 48" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
            <path d="M 97 57 Q 83 47 73 48" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
            <path class="owl-flame" d="M 15 88 L 10 112 L 16 105 L 20 116 L 23 102 L 24 89 Z" fill="#fb923c"/>
            <path class="owl-flame flame2" d="M 105 88 L 100 112 L 106 105 L 110 116 L 113 102 L 111 89 Z" fill="#fb923c"/>
            <path class="owl-flame" d="M 16 89 L 14 105 L 18 100 L 20 108 L 21 96 Z" fill="#fde047"/>
            <path class="owl-flame flame2" d="M 106 89 L 104 105 L 108 100 L 110 108 L 111 96 Z" fill="#fde047"/>
        </g>`;
        default: return '';
    }
}

export function owlSVG(equipped = {}, cls = '') {
    const g = equipped.glasses;
    return `<svg viewBox="0 0 120 120" class="${cls}" xmlns="http://www.w3.org/2000/svg">
        ${auraSVG(equipped.aura)}
        ${capeSVG(equipped.cape)}
        <polygon points="33,20 41,40 25,35" fill="#78350f"/>
        <polygon points="87,20 79,40 95,35" fill="#78350f"/>
        <ellipse cx="27" cy="72" rx="9" ry="20" fill="#92400e" transform="rotate(10 27 72)"/>
        <ellipse cx="93" cy="72" rx="9" ry="20" fill="#92400e" transform="rotate(-10 93 72)"/>
        <ellipse cx="60" cy="66" rx="34" ry="40" fill="#b45309"/>
        <ellipse cx="60" cy="80" rx="21" ry="25" fill="#fde68a"/>
        <circle cx="45" cy="50" r="13" fill="#ffffff"/>
        <circle cx="75" cy="50" r="13" fill="#ffffff"/>
        ${g === 'glasses-star' ? '' : `
        <circle cx="45" cy="52" r="6" fill="#0f172a"/>
        <circle cx="75" cy="52" r="6" fill="#0f172a"/>
        <circle cx="47" cy="49.5" r="2" fill="#ffffff"/>
        <circle cx="77" cy="49.5" r="2" fill="#ffffff"/>`}
        <polygon points="60,58 54,67 66,67" fill="#f59e0b"/>
        <ellipse cx="48" cy="105" rx="7" ry="4" fill="#f59e0b"/>
        <ellipse cx="72" cy="105" rx="7" ry="4" fill="#f59e0b"/>
        ${neckSVG(equipped.neck)}
        ${glassesSVG(equipped.glasses)}
        ${hatSVG(equipped.hat)}
    </svg>`;
}
