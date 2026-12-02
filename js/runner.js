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

function genQuestion(mode) {
    const lvl = state.level || 'easy';
    const m = mode === 'mix' ? ['add', 'sub', 'mult'][Math.floor(Math.random() * 3)] : mode;
    if (m === 'add') {
        const max = lvl === 'easy' ? 15 : lvl === 'medium' ? 60 : 200;
        const a = 2 + Math.floor(Math.random() * max), b = 2 + Math.floor(Math.random() * max);
        return { text: `${a} + ${b}`, answer: a + b };
    }
    if (m === 'sub') {
        const max = lvl === 'easy' ? 15 : lvl === 'medium' ? 60 : 200;
        const a = 4 + Math.floor(Math.random() * max), b = 1 + Math.floor(Math.random() * a);
        return { text: `${a} − ${b}`, answer: a - b };
    }
    const maxA = lvl === 'easy' ? 5 : lvl === 'medium' ? 10 : 12;
    const maxB = lvl === 'easy' ? 5 : lvl === 'medium' ? 10 : 12;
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
        speed: 3.2, dist: 0, t: 0,
        hearts: 3, streak: 0, best: 0, cleared: 0,
        obstacles: [], particles: [], clouds: Array.from({ length: 5 }, (_, i) => ({ x: i * 220 + Math.random() * 100, y: 30 + Math.random() * 80, s: 0.6 + Math.random() * 0.7 })),
        playerY: 0, jumpT: -1, stumbleT: 0,
        typed: '', feedback: null, over: false, shakeT: 0
    };
    spawnObstacle(700);
    const loop = () => { if (!R) return; tick(); draw(); R.raf = requestAnimationFrame(loop); };
    // fokusera siffertangenterna
    renderNumpad();
    loop();
}

function spawnObstacle(x) {
    const q = genQuestion(R.mode);
    R.obstacles.push({ x: x ?? R.w + 100, q, answered: false, w: 84, h: 74 });
}

function tick() {
    if (R.over) return;
    R.t += 1;
    R.dist += R.speed;
    const speedUp = Math.min(2.8, R.cleared * 0.08);
    R.speed = 3.2 + speedUp;
    for (const c of R.clouds) { c.x -= R.speed * 0.15; if (c.x < -120) c.x = R.w + 120; }
    for (const o of R.obstacles) o.x -= R.speed;
    // spawn nästa hinder
    const last = R.obstacles[R.obstacles.length - 1];
    const gap = Math.max(380, 560 - R.cleared * 8);
    if (!last || last.x < R.w - gap) spawnObstacle();
    // kollision?
    const px = 170;
    for (const o of R.obstacles) {
        if (!o.answered && o.x < px + 40 && o.x > px - 90) {
            // träff! fel svar eller inget svar alls
            hitObstacle(o, false);
        }
    }
    R.obstacles = R.obstacles.filter(o => o.x > -140 && !o.gone);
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
    R.streak += 1;
    R.cleared += 1;
    R.best = Math.max(R.best, R.streak);
    R.typed = '';
    renderNumpad();
    playSound('correct');
    R.jumpT = 0;
    R.feedback = { text: ['Kanon!', 'Snyggt!', 'Flygande!', 'Klockrent!', 'Blixtsnabbt!'][Math.floor(Math.random() * 5)], life: 50, color: '#059669' };
    burst(o.x + 40, 310, '#fbbf24', 18);
    o.gone = true;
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
            `<div class="text-5xl font-black text-white mb-1">${R.cleared}</div>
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
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(0.62, '#bae6fd');
    sky.addColorStop(1, '#dbeafe');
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
    for (let i = 0; i < 30; i++) {
        const gx = ((i * 60 - R.dist % 60 * 1) % (w + 60) + w + 60) % (w + 60) - 30;
        ctx.fillRect(gx - R.dist % 60 + 30, 380, 5, 12);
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
    // HUD: hjärtan + streak
    ctx.textAlign = 'left';
    ctx.font = '26px system-ui';
    ctx.fillText('❤️'.repeat(Math.max(0, R.hearts)) + '🖤'.repeat(Math.max(0, 3 - R.hearts)), 14, 38);
    ctx.textAlign = 'right';
    ctx.font = '900 22px system-ui';
    ctx.fillStyle = '#0c4a6e';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 4;
    const sText = `🔥${R.streak}  🏃${R.cleared}`;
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
    // kropp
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
    // spricktextur
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, o.h * 0.3); ctx.lineTo(o.w - 12, o.h * 0.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, o.h * 0.7); ctx.lineTo(o.w - 8, o.h * 0.75); ctx.stroke();
    // frågan
    ctx.fillStyle = '#fef3c7';
    ctx.font = '900 21px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(o.q.text, o.w / 2, o.h / 2 + 8);
    ctx.restore();
}

function drawPlayer() {
    const { ctx } = R;
    const px = 170;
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
    ctx.font = '64px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('🦊', 0, 20);
    ctx.restore();
}
