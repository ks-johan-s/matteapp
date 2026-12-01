/* =============================================================
   UGGLAN OLLE — SVG-komponent med accessoarlager
   owlSVG(equipped) → svg-sträng. equipped = {hat, glasses, neck}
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

export function owlSVG(equipped = {}, cls = '') {
    const g = equipped.glasses;
    return `<svg viewBox="0 0 120 120" class="${cls}" xmlns="http://www.w3.org/2000/svg">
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
