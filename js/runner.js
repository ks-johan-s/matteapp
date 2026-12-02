// js/runner.js — Mattelöparen: svara rätt i tid för att hoppa över hindren!
// Canvas-baserat arcade-läge med parallax, squash & stretch och partiklar.
import { state, playSound, addReward } from './core.js';

let R = null; // runtime

const MODES = {
    add: { icon: '➕', label: 'Addition' },
    sub: { icon: '➖', label: 'Subtraktion' },
    mult: { icon: '✖️', label: 'Multiplikation' },
    mix: { icon: '🎲', label: 'Blandat' }
};

function genQuestion(mode, levelNum = 1, adapt = 1) {
    const lvl = state.level || 'easy';
    const boost = (levelNum - 1) * 0.5; // varje nivå höjer taket
    const sc = adapt; // adaptiv live-svårighet: 0.4 (mycket enklare) – 1.6
    const m = mode === 'mix' ? ['add', 'sub', 'mult'][Math.floor(Math.random() * 3)] : mode;
    if (m === 'add') {
        const max = Math.max(6, Math.round((lvl === 'easy' ? 15 : lvl === 'medium' ? 60 : 200) * (1 + boost) * sc));
        const a = 2 + Math.floor(Math.random() * max), b = 2 + Math.floor(Math.random() * max);
        return { text: `${a} + ${b}`, answer: a + b };
    }
    if (m === 'sub') {
        const max = Math.max(7, Math.round((lvl === 'easy' ? 15 : lvl === 'medium' ? 60 : 200) * (1 + boost) * sc));
        const a = 4 + Math.floor(Math.random() * max), b = 1 + Math.floor(Math.random() * a);
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const cap = lvl === 'easy' ? 5 : lvl === 'medium' ? 10 : 12;
    const capA = Math.max(2, Math.round(cap * sc));
    const maxA = Math.min(15, capA + Math.floor((levelNum - 1) / 2)), maxB = maxA === capA ? capA : Math.min(15, capA + 1);
    const a = 2 + Math.floor(Math.random() * (maxA - 1)), b = 2 + Math.floor(Math.random() * (maxB - 1));
    return { text: `${a} × ${b}`, answer: a * b };
}

export function startRunner() {
    playSound('click');
    const overlay = document.getElementById('runner-overlay');
    if (!overlay) return;
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    showRunnerMenu();
}

export function closeRunner() {
    if (R) { cancelAnimationFrame(R.raf); R = null; }
    document.getElementById('runner-overlay')?.classList.add('hidden');
    document.body.style.overflow = '';
    window.speechSynthesis?.cancel();
    playSound('click');
}

function showRunnerMenu() {
    document.getElementById('runner-menu').classList.remove('hidden');
    document.getElementById('runner-game').classList.add('hidden');
    document.getElementById('runner-modes').innerHTML = Object.entries(MODES).map(([k, m]) =>
        `<button onclick="runnerGo('${k}')" class="runner-mode-btn">${m.icon}<span>${m.label}</span></button>`).join('');
    const best = Number(localStorage.getItem('runnerBest') || 0);
    document.getElementById('runner-best').textContent = best > 0 ? `🏆 Ditt rekord: ${best} hinder i rad!` : '';
}

export function runnerGo(mode) {
    playSound('correct');
    document.getElementById('runner-menu').classList.add('hidden');
    document.getElementById('runner-game').classList.remove('hidden');
    const canvas = document.getElementById('runner-canvas');
    R = {
        mode, canvas, ctx: canvas.getContext('2d'),
        w: 900, h: 420,
        speed: 2.3, dist: 0, t: 0,
        hearts: 5, streak: 0, best: 0, cleared: 0,
        level: 1, inLevel: 0, need: 4, levelBannerT: 0, adapt: 0.55,
        obstacles: [], particles: [], clouds: Array.from({ length: 5 }, (_, i) => ({ x: i * 220 + Math.random() * 100, y: 30 + Math.random() * 80, s: 0.6 + Math.random() * 0.7 })),
        playerY: 0, jumpT: -1, stumbleT: 0, px: 170, dash: null,
        typed: '', feedback: null, over: false, shakeT: 0
    };
    spawnObstacle(700);
    const loop = () => { if (!R) return; tick(); draw(); R.raf = requestAnimationFrame(loop); };
    // fokusera siffertangenterna
    renderNumpad();
    loop();
}

function spawnObstacle(x) {
    const q = genQuestion(R.mode, R.level, R.adapt);
    const kinds = ['log', 'rock', 'bush'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    R.obstacles.push({ x: x ?? R.w + 100, q, answered: false, w: 84, h: 74, kind });
}

function tick() {
    if (R.over) return;
    R.t += 1;

    const speedUp = Math.min(2.2, R.cleared * 0.07);
    R.speed = 2.3 + speedUp;
    // slow-mo: obesvarat hinder nära? ge eleven tid att tänka — världen saktar in
    const px0 = 170;
    const nearest = R.obstacles.find(o => !o.answered);
    const nearDist = nearest ? nearest.x - px0 : 9999;
    const slowmo = nearest && nearDist < 280 && nearDist > -90 && !R.over;
    const eff = R.speed * (slowmo ? 0.42 : 1);
    R.slowmo = slowmo;
    R.dist += eff;
    for (const c of R.clouds) { c.x -= eff * 0.15; if (c.x < -120) c.x = R.w + 120; }
    // fåglar — liv i skyn
    if (R.birdTimer-- <= 0) {
        R.birds.push({ x: R.w + 40, y: 50 + Math.random() * 130, spd: 1.6 + Math.random() * 1.4, flap: Math.random() * 6 });
        R.birdTimer = 400 + Math.random() * 500;
    }
    for (const b of R.birds) { b.x -= b.spd; b.flap += 0.15; }
    R.birds = R.birds.filter(b => b.x > -40);
    if (R.levelBannerT > 0) R.levelBannerT -= 1;
    const frozen = R.levelBannerT > 40; // kort andningspaus vid nivåkiftet
    for (const o of R.obstacles) { if (!frozen) o.x -= eff; }
    // spawn nästa hinder
    const last = R.obstacles[R.obstacles.length - 1];
    const gap = Math.max(380, 560 - R.cleared * 8);
    if (!last || last.x < R.w - gap) spawnObstacle();
    // kollision?
    const px = R.px;
    for (const o of R.obstacles) {
        if (!o.answered && !o.dashTarget && o.x < px + 40 && o.x > px - 90) {
            // träff! fel svar eller inget svar alls
            hitObstacle(o, false);
        }
    }
    R.obstacles = R.obstacles.filter(o => o.x > -140 && !o.gone);
    // dash-sekvensen: spring fram → hoppa över → glid tillbaka
    if (R.dash) {
        const d = R.dash;
        if (d.phase === 'run') {
            R.px += 7; // sprint!
            const targetX = Math.max(d.o.x, R.px);
            if (R.px >= d.o.x - 26 || d.o.x <= R.px + 10) {
                d.phase = 'jump';
                R.jumpT = 0;
            }
        } else if (d.phase === 'jump') {
            R.px += 2.5; // fortsatt fart i luften
            if (!d.shattered && R.jumpT > 14) {
                // mitthöjd över hindret — DÅ sprängs det!
                d.shattered = true;
                burst(d.o.x + 40, 310, '#fbbf24', 18);
                playSound('correct');
                d.o.gone = true;
            }
            if (R.jumpT >= 43) d.phase = 'return';
        } else if (d.phase === 'return') {
            R.px -= 4.5;
            if (R.px <= 170) { R.px = 170; R.dash = null; }
        }
    }
    for (const p of R.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 1; }
    R.particles = R.particles.filter(p => p.life > 0);
    if (R.jumpT >= 0) { R.jumpT += 1; if (R.jumpT > 44) R.jumpT = -1; }
    if (R.stumbleT > 0) R.stumbleT -= 1;
    if (R.shakeT > 0) R.shakeT -= 1;
    if (R.feedback && R.feedback.life > 0) R.feedback.life -= 1;
}

function hitObstacle(o, wasWrong) {
    o.answered = true;
    R.hearts -= 1;
    R.streak = 0;
    R.adapt = Math.max(0.4, R.adapt * 0.75); // adaptivt: nästa frågor blir enklare
    R.stumbleT = 30;
    R.shakeT = 18;
    R.typed = '';
    renderNumpad();
    playSound('wrong');
    R.feedback = { text: `🙈 ${o.q.text} = ${o.q.answer}!`, life: 90, color: '#dc2626' };
    burst(210, 300, '#94a3b8', 14);
    o.gone = true;
    if (R.hearts <= 0) gameOver();
}

function clearObstacle(o) {
    o.answered = true;
    o.clearedByDash = true;
    R.streak += 1;
    R.cleared += 1;
    R.adapt = Math.min(1.6, R.adapt * 1.06);
    R.best = Math.max(R.best, R.streak);
    R.typed = '';
    renderNumpad();
    playSound('correct');
    // räven skyndar sig fram mot hindret och hoppar över det!
    R.dash = { phase: 'run', o };
    o.dashTarget = true;
    R.feedback = { text: ['Kanon!', 'Snyggt!', 'Flygande!', 'Klockrent!', 'Blixtsnabbt!'][Math.floor(Math.random() * 5)], life: 50, color: '#059669' };
    R.inLevel += 1;
    if (R.inLevel >= R.need) {
        // nivå klarad! 🎉
        R.level += 1;
        R.inLevel = 0;
        R.need = Math.min(9, 3 + R.level);
        R.hearts = Math.min(5, R.hearts + 1); // ett hjärta tillbaka som belöning
        R.levelBannerT = 120;
        R.feedback = null;
        playSound('fanfare');
        burst(R.w / 2, 200, '#fbbf24', 30);
        burst(R.w / 2 - 120, 160, '#4ade80', 20);
        burst(R.w / 2 + 120, 160, '#f472b6', 20);
    }

}

function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 3.5;
        R.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 24 + Math.random() * 18, color, r: 2 + Math.random() * 3.5 });
    }
}

function gameOver() {
    R.over = true;
    playSound('fanfare');
    const prev = Number(localStorage.getItem('runnerBest') || 0);
    if (R.best > prev) localStorage.setItem('runnerBest', String(R.best));
    const stars = Math.min(8, Math.floor(R.cleared / 3) + (R.best >= 5 ? 1 : 0));
    if (stars > 0) addReward(stars);
    setTimeout(() => {
        document.getElementById('runner-gameover').classList.remove('hidden');
        document.getElementById('runner-go-stats').innerHTML =
            `<div class="text-sky-200 font-bold mb-1">Du nådde nivå ${R.level}!</div><div class="text-5xl font-black text-white mb-1">${R.cleared}</div>
             <div class="text-amber-200 font-bold mb-2">hinder klarade!</div>
             <div class="text-white/90 font-bold">🔥 bästa streak: ${R.best}${R.best > prev && R.best >= 3 ? ' — NYTT REKORD! 🏆' : ''}</div>
             ${stars > 0 ? `<div class="text-amber-300 font-black text-xl mt-2">+${stars} ⭐ till butiken!</div>` : ''}`;
    }, 600);
}

export function runnerAgain() {
    document.getElementById('runner-gameover').classList.add('hidden');
    runnerGo(R?.mode || 'add');
}

export function runnerMenu() {
    document.getElementById('runner-gameover').classList.add('hidden');
    if (R) { cancelAnimationFrame(R.raf); R = null; }
    showRunnerMenu();
}

/* ---------- input ---------- */

function renderNumpad() {
    const el = document.getElementById('runner-numpad');
    if (!el || !R) return;
    el.innerHTML = `
        <div class="runner-typed">${R.typed || '&nbsp;'}</div>
        <div class="runner-keys">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button onclick="runnerKey(${n})" class="runner-key">${n}</button>`).join('')}
            <button onclick="runnerKey('back')" class="runner-key runner-key-fn">⌫</button>
            <button onclick="runnerKey(0)" class="runner-key">0</button>
            <button onclick="runnerKey('go')" class="runner-key runner-key-go">➜</button>
        </div>`;
}

export function runnerKey(k) {
    if (!R || R.over) return;
    if (k === 'back') R.typed = R.typed.slice(0, -1);
    else if (k === 'go') submitAnswer();
    else if (R.typed.length < 4) R.typed += String(k);
    renderNumpad();
    if (k !== 'go') playSound('click');
}

function submitAnswer() {
    if (!R.typed) return;
    // hitta närmaste obesvarade hinder
    const o = R.obstacles.find(o => !o.answered);
    if (!o) { R.typed = ''; renderNumpad(); return; }
    const val = parseInt(R.typed, 10);
    if (val === o.q.answer) clearObstacle(o);
    else {
        playSound('wrong');
        R.feedback = { text: '🤔 Inte riktigt — räkna om!', life: 55, color: '#d97706' };
        R.adapt = Math.max(0.4, R.adapt * 0.9);
        R.typed = '';
        renderNumpad();
        R.shakeT = 10;
    }
}

// tangentbord
document.addEventListener('keydown', (e) => {
    if (!R || R.over || document.getElementById('runner-overlay')?.classList.contains('hidden')) return;
    if (/^[0-9]$/.test(e.key)) runnerKey(Number(e.key));
    else if (e.key === 'Backspace') runnerKey('back');
    else if (e.key === 'Enter') runnerKey('go');
});

/* ---------- rendering ---------- */

function draw() {
    const { ctx, w, h } = R;
    ctx.save();
    if (R.shakeT > 0) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
    // himmel
    // himlen skiftar subtilt per nivå: dagsljus → guldgul → solnedgång
    const skyThemes = [
        ['#7dd3fc', '#bae6fd', '#dbeafe'],
        ['#60a5fa', '#a5d8ff', '#fef3c7'],
        ['#818cf8', '#c4b5fd', '#fed7aa'],
        ['#c084fc', '#f0abfc', '#fecaca']
    ];
    const theme = skyThemes[Math.min(skyThemes.length - 1, Math.floor((R.level - 1) / 2))];
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, theme[0]);
    sky.addColorStop(0.62, theme[1]);
    sky.addColorStop(1, theme[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(-10, -10, w + 20, h + 20);
    // sol
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.beginPath(); ctx.arc(w - 90, 62, 34, 0, 7); ctx.fill();
    // moln
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const c of R.clouds) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 42 * c.s, 18 * c.s, 0, 0, 7);
        ctx.ellipse(c.x + 26 * c.s, c.y + 5 * c.s, 30 * c.s, 14 * c.s, 0, 0, 7);
        ctx.ellipse(c.x - 26 * c.s, c.y + 6 * c.s, 26 * c.s, 12 * c.s, 0, 0, 7);
        ctx.fill();
    }
    // fåglar — enkla v-formade streck som flaxar
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 2.5;
    for (const b of R.birds) {
        const flapY = Math.sin(b.flap) * 4;
        ctx.beginPath();
        ctx.moveTo(b.x - 8, b.y);
        ctx.quadraticCurveTo(b.x - 3, b.y - 5 - flapY, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 3, b.y - 5 - flapY, b.x + 8, b.y);
        ctx.stroke();
    }
    // kullar (parallax)
    ctx.fillStyle = '#86efac';
    for (let i = 0; i < 4; i++) {
        const hx = ((i * 330 - (R.dist * 0.3) % 1320) + 1320) % 1320 - 180;
        ctx.beginPath(); ctx.ellipse(hx, 348, 240, 90, 0, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#4ade80';
    for (let i = 0; i < 5; i++) {
        const hx = ((i * 260 - (R.dist * 0.55) % 1300) + 1300) % 1300 - 150;
        ctx.beginPath(); ctx.ellipse(hx, 372, 190, 66, 0, Math.PI, 0); ctx.fill();
    }
    // mark
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(-10, 372, w + 20, h - 372 + 10);
    ctx.fillStyle = '#4d7c0f';
    const period = w + 60;
    for (let i = 0; i < 30; i++) {
        const gx = (((i * 60 - R.dist) % period) + period) % period - 30;
        ctx.fillRect(gx, 380, 5, 12);
    }
    // dekorationer: blommor, svampar och tuvor — fasta platser i världen
    // (pseudo-slumpade utifrån index så samma värld rullar förbi)
    const decoPeriod = w + 200;
    for (let i = 0; i < 14; i++) {
        const seed = (i * 137) % 11;
        const gx = (((i * 173 + seed * 40 - R.dist) % decoPeriod) + decoPeriod) % decoPeriod - 60;
        const gy = 372;
        if (seed % 3 === 0) {
            // blomma
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(gx, gy - 12, 3, 12);
            ctx.fillStyle = ['#f472b6', '#fbbf24', '#a78bfa'][seed % 3];
            for (let p = 0; p < 5; p++) {
                const a = (p / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(gx + 1 + Math.cos(a) * 5, gy - 14 + Math.sin(a) * 5, 3.4, 0, 7);
                ctx.fill();
            }
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath(); ctx.arc(gx + 1, gy - 14, 3, 0, 7); ctx.fill();
        } else if (seed % 3 === 1) {
            // svamp
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(gx, gy - 8, 6, 8);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(gx + 3, gy - 8, 8, Math.PI, 0); ctx.fill();
        } else {
            // grästuva
            ctx.strokeStyle = '#3f6212';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx - 2, gy - 10, gx - 5, gy - 13);
            ctx.moveTo(gx + 3, gy); ctx.quadraticCurveTo(gx + 4, gy - 11, gx + 7, gy - 14);
            ctx.moveTo(gx + 6, gy); ctx.quadraticCurveTo(gx + 8, gy - 8, gx + 11, gy - 10);
            ctx.stroke();
        }
    }
    // hinder
    for (const o of R.obstacles) drawObstacle(o);
    // spelare
    drawPlayer();
    // partiklar
    for (const p of R.particles) {
        ctx.globalAlpha = Math.min(1, p.life / 18);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // feedback-text
    if (R.feedback && R.feedback.life > 0) {
        ctx.font = '900 26px system-ui';
        ctx.textAlign = 'center';
        ctx.fillStyle = R.feedback.color;
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 5;
        ctx.strokeText(R.feedback.text, w / 2, 92);
        ctx.fillText(R.feedback.text, w / 2, 92);
    }
    // nivåklarad-banner — stort och festligt
    if (R.levelBannerT > 0) {
        const alpha = Math.min(1, R.levelBannerT / 30, (120 - R.levelBannerT) / 20 + 0.3);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(99, 102, 241, 0.92)';
        ctx.beginPath();
        ctx.roundRect(w / 2 - 240, 130, 480, 120, 24);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef3c7';
        ctx.font = '900 34px system-ui';
        ctx.fillText(`🎉 Nivå ${R.level - 1} klarad!`, w / 2, 178);
        ctx.font = '800 20px system-ui';
        ctx.fillStyle = 'white';
        ctx.fillText(`Nu börjar nivå ${R.level} — snabbare och klurigare! ❤️+1`, w / 2, 215);
        ctx.globalAlpha = 1;
    }
    // HUD: hjärtan + streak
    ctx.textAlign = 'left';
    ctx.font = '26px system-ui';
    ctx.fillText('❤️'.repeat(Math.max(0, R.hearts)) + '🖤'.repeat(Math.max(0, 5 - R.hearts)), 14, 38);
    ctx.textAlign = 'right';
    ctx.font = '900 22px system-ui';
    ctx.fillStyle = '#0c4a6e';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    const sText = `Nivå ${R.level} (${R.inLevel}/${R.need})  🔥${R.streak}`;
    ctx.strokeText(sText, w - 14, 36);
    ctx.fillText(sText, w - 14, 36);
    ctx.restore();
}

function drawObstacle(o) {
    const { ctx } = R;
    const baseY = 372;
    // stock-liknande stenblock
    ctx.save();
    ctx.translate(o.x, baseY - o.h);
    // slow-mo-glöd: hindret 'väntar in' eleven
    if (R.slowmo && !o.answered) {
        ctx.save();
        ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.roundRect(-4, -4, o.w + 8, o.h + 8, 16);
        ctx.fill();
        ctx.restore();
    }
    // kropp — tre typer: stock, sten, buske
    const kind = o.kind || 'log';
    if (kind === 'rock') {
        // grå sten, lite spetsigare form
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#78716c');
        grad.addColorStop(1, '#44403c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, o.h * 0.14, o.w, o.h * 0.86, [8, 8, 16, 16]);
        ctx.fill();
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(41, 37, 36, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, o.h * 0.45); ctx.lineTo(o.w - 18, o.h * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(20, o.h * 0.75); ctx.lineTo(o.w - 14, o.h * 0.72); ctx.stroke();
    } else if (kind === 'bush') {
        // taggig buske — rundare, grön
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#16a34a');
        grad.addColorStop(1, '#14532d');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, o.h * 0.08, o.w, o.h * 0.92, [22, 22, 10, 10]);
        ctx.fill();
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // bladdetaljer
        ctx.fillStyle = 'rgba(220, 252, 231, 0.25)';
        for (const [bx, by] of [[16, 24], [48, 18], [60, 44], [22, 52]]) {
            ctx.beginPath(); ctx.ellipse(bx, by + 4, 7, 4, -0.5, 0, 7); ctx.fill();
        }
    } else {
        // stock (original)
        const grad = ctx.createLinearGradient(0, 0, 0, o.h);
        grad.addColorStop(0, '#a16207');
        grad.addColorStop(1, '#713f12');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, 0, o.w, o.h, 14);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(8, o.h * 0.3); ctx.lineTo(o.w - 12, o.h * 0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(12, o.h * 0.7); ctx.lineTo(o.w - 8, o.h * 0.75); ctx.stroke();
    }
    // frågan
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 21px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(o.q.text, o.w / 2, o.h / 2 + 8);
    ctx.restore();
}

function drawPlayer() {
    const { ctx } = R;
    const px = R.px;
    const baseY = 372;
    let y = baseY, squashX = 1, squashY = 1, rot = 0;
    if (R.jumpT >= 0) {
        // hopparc: upp och ner över ~44 frames
        const t = R.jumpT / 44;
        y = baseY - Math.sin(t * Math.PI) * 130;
        rot = Math.sin(t * Math.PI) * -0.18;
        squashX = 0.92; squashY = 1.1;
    } else if (R.stumbleT > 0) {
        rot = Math.sin(R.stumbleT * 0.9) * 0.22;
        y = baseY + 4;
    } else {
        // springstuds
        y = baseY - Math.abs(Math.sin(R.t * 0.16)) * 7;
        squashY = 1 + Math.sin(R.t * 0.32) * 0.045;
        squashX = 1 - Math.sin(R.t * 0.32) * 0.045;
    }
    ctx.save();
    ctx.translate(px, y - 46);
    ctx.rotate(rot);
    ctx.scale(squashX, squashY);
    ctx.font = '64px system-ui';
    ctx.textAlign = 'center';
    // skugga på marken
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    const shadowScale = R.jumpT >= 0 ? 1 - Math.sin((R.jumpT / 44) * Math.PI) * 0.55 : 1;
    ctx.ellipse(px, baseY - 2, 30 * shadowScale, 7 * shadowScale, 0, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.translate(px, y - 46);
    ctx.rotate(rot);
    ctx.scale(squashX, squashY);
    ctx.font = '64px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#292524'; // solid — skuggans 18%-fillStyle får inte ärvas
    ctx.fillText('🦊', 0, 20);
    ctx.restore();
}
