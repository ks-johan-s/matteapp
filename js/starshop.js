/* =============================================================
   STJÄRNBUTIKEN — spenderbara stjärnor, kosmetiska belöningar
   Köp accessoarer till ugglan Olle och teman till appen.
   Innehåll spärras aldrig — detta är ren belöning.
============================================================== */
import { state, saveState, playSound } from './core.js';
import { owlSVG } from './owl.js';

export const SHOP_ITEMS = [
    { id: 'hat-party',       slot: 'hat',         name: 'Partyhatt',          price: 15,  desc: 'För mattegenier som firar!' },
    { id: 'neck-bowtie',     slot: 'neck',        name: 'Röd rosett',         price: 15,  desc: 'Så stilig!' },
    { id: 'glasses-round',   slot: 'glasses',     name: 'Professorsglasögon', price: 20,  desc: 'Klokskap i glas och stål.' },
    { id: 'neck-scarf',      slot: 'neck',        name: 'Randig halsduk',     price: 25,  desc: 'Mysig på kvällspasset.' },
    { id: 'hat-wizard',      slot: 'hat',         name: 'Trollkarlshatt',     price: 30,  desc: 'Matte är magi!' },
    { id: 'theme-sunset',    slot: 'theme',       name: 'Tema: Solnedgång',   price: 35,  desc: 'Varmare färger i hela appen.' },
    { id: 'theme-forest',    slot: 'theme',       name: 'Tema: Skogen',       price: 35,  desc: 'Friska gröna toner.' },
    { id: 'theme-candy',     slot: 'theme',       name: 'Tema: Godisbutik',   price: 35,  desc: 'Rosa och lila drömmar.' },
    { id: 'glasses-star',    slot: 'glasses',     name: 'Stjärnglasögon',     price: 40,  desc: 'För riktiga superstjärnor.' },
    { id: 'neck-medal',      slot: 'neck',        name: 'Guldmedalj',         price: 50,  desc: 'Mästarens metall.' },
    { id: 'hat-crown',       slot: 'hat',         name: 'Guldkrona',          price: 60,  desc: 'Kungligt räknekunskap.' },
    { id: 'fx-confetti',     slot: 'celebration', name: 'Konfettiregn',       price: 75,  desc: 'Färgglatt regn vid rätt svar.' },
    { id: 'hat-grad',        slot: 'hat',         name: 'Studentmössa',       price: 80,  desc: 'Den tuffaste utmaningen!' },
    { id: 'aura-sparkle',    slot: 'aura',        name: 'Stjärnstoft',        price: 85,  desc: 'Olle glittrar som en riktig mattestjärna.' },
    { id: 'hat-viking',      slot: 'hat',         name: 'Vikingahjälm',       price: 90,  desc: 'För modiga hjärnor i huvudräkningsfjärden.' },
    { id: 'theme-ocean',     slot: 'theme',       name: 'Tema: Undervatten',  price: 90,  desc: 'Bubblor och havsblått i hela appen.' },
    { id: 'hat-astro',       slot: 'hat',         name: 'Astronauthjälm',     price: 95,  desc: 'Redo för rymdräkning bland stjärnorna.' },
    { id: 'theme-space',     slot: 'theme',       name: 'Tema: Rymden',       price: 100, desc: 'Stjärnor, nebulosor och mörk rymd bakom korten.' },
    { id: 'theme-disco',     slot: 'theme',       name: 'Tema: Disco',        price: 100, desc: 'Neonljus, spegelkuleprickar och mattefunk.' },
    { id: 'fx-star-rain',    slot: 'celebration', name: 'Stjärnregn',         price: 105, desc: 'Guldiga stjärnor faller när du räknar rätt.' },
    { id: 'aura-rainbow',    slot: 'aura',        name: 'Regnbågsglöd',       price: 110, desc: 'En mjuk regnbåge pulserar runt Olle.' },
    { id: 'cape-hero',       slot: 'cape',        name: 'Superhjälte-cape',   price: 110, desc: 'Kapten Huvudräkning är här!' },
    { id: 'cape-jetpack',    slot: 'cape',        name: 'Jetpack',            price: 125, desc: 'Små lågor för stora räknesprång.' },
    { id: 'aura-lightning',  slot: 'aura',        name: 'Blixtaura',          price: 130, desc: 'Snabba blixtar för snabba tankar.' },
    { id: 'fx-fireworks',    slot: 'celebration', name: 'Fyrverkeri',         price: 140, desc: 'Maximal fest när svaret sitter!' },
];

const SLOT_ORDER = ['aura', 'cape', 'celebration', 'theme', 'hat', 'glasses', 'neck'];
const SLOT_NAMES = {
    hat: '🎩 Hattar',
    glasses: '👓 Glasögon',
    neck: '🎀 Hals & bröst',
    cape: '🦸 Cape & jetpack',
    aura: '✨ Effekter runt Olle',
    theme: '🎨 App-teman',
    celebration: '🎉 Firandeeffekter'
};

function blankEquipped() {
    return Object.fromEntries(SLOT_ORDER.map(slot => [slot, null]));
}

function inventory() {
    if (!state.inventory) state.inventory = { owned: [], equipped: blankEquipped() };
    if (!Array.isArray(state.inventory.owned)) state.inventory.owned = [];
    state.inventory.equipped = { ...blankEquipped(), ...(state.inventory.equipped || {}) };
    return state.inventory;
}

export function getEquipped() {
    const eq = inventory().equipped;
    return { hat: eq.hat, glasses: eq.glasses, neck: eq.neck, cape: eq.cape, aura: eq.aura };
}

export function updateOwl() {
    const svg = owlSVG(getEquipped(), 'w-full h-full');
    const header = document.getElementById('header-owl');
    if (header) header.innerHTML = svg;
    const guide = document.getElementById('olle-body');
    if (guide) guide.innerHTML = svg;
    const home = document.getElementById('home-owl');
    if (home) home.innerHTML = svg;
}

// Liten glädjeflax när man trycker på honom på startsidan
export function homeOwlTap() {
    playSound('correct');
    const el = document.getElementById('home-owl');
    if (!el) return;
    el.classList.remove('home-owl-cheer');
    void el.offsetWidth;
    el.classList.add('home-owl-cheer');
    el.addEventListener('animationend', () => el.classList.remove('home-owl-cheer'), { once: true });
}

export function applyTheme() {
    const t = inventory().equipped.theme;
    if (t && t.startsWith('theme-')) document.body.dataset.theme = t.replace('theme-', '');
    else delete document.body.dataset.theme;
}

export function buyShopItem(id) {
    const item = SHOP_ITEMS.find(i => i.id === id);
    const inv = inventory();
    if (!item || inv.owned.includes(id)) return;
    if (state.stars < item.price) {
        playSound('wrong');
        const el = document.getElementById('shop-stars-note');
        if (el) {
            el.textContent = `Du behöver ${item.price - state.stars} ⭐ till – fortsätt räkna, du fixar det!`;
            el.classList.remove('hidden');
        }
        return;
    }
    state.stars -= item.price;
    inv.owned.push(id);
    inv.equipped[item.slot] = id;
    document.getElementById('star-count').textContent = state.stars;
    saveState();
    playSound('correct');
    if (item.slot === 'theme') applyTheme();
    updateOwl();
    renderShopItems();
    if (item.price >= 75) setTimeout(() => launchCelebration(item.slot === 'celebration' ? item.id : 'fx-confetti', 2), 120);
}

export function toggleEquipItem(id) {
    const item = SHOP_ITEMS.find(i => i.id === id);
    const inv = inventory();
    if (!item || !inv.owned.includes(id)) return;
    inv.equipped[item.slot] = inv.equipped[item.slot] === id ? null : id;
    saveState();
    playSound('click');
    if (item.slot === 'theme') applyTheme();
    updateOwl();
    renderShopItems();
}

function celebrationPreview(id) {
    const kind = id.replace('fx-', '');
    const bits = Array.from({ length: 10 }, (_, i) => {
        const x = 9 + ((i * 17) % 49);
        const y = 7 + ((i * 23) % 47);
        const delay = ((i % 5) * 0.18).toFixed(2);
        const hue = [45, 340, 200, 130, 275][i % 5];
        return `<i style="--x:${x}px;--y:${y}px;--delay:${delay}s;--h:${hue}"></i>`;
    }).join('');
    return `<div class="shop-fx-prev shop-fx-prev-${kind}">${bits}</div>`;
}

function itemCard(item) {
    const inv = inventory();
    const owned = inv.owned.includes(item.id);
    const equipped = inv.equipped[item.slot] === item.id;
    const afford = state.stars >= item.price;
    const premium = item.price >= 75;
    const preview = item.slot === 'theme'
        ? `<div class="w-16 h-16 rounded-2xl shadow-inner shop-theme-prev-${item.id.replace('theme-', '')}"></div>`
        : item.slot === 'celebration'
            ? celebrationPreview(item.id)
            : `<div class="w-16 h-16">${owlSVG({ [item.slot]: item.id }, 'w-full h-full drop-shadow')}</div>`;
    const btn = !owned
        ? `<button onclick="buyShopItem('${item.id}')" class="btn-3d w-full text-sm font-extrabold px-3 py-2 rounded-xl ${afford ? 'bg-amber-400 text-amber-950' : 'bg-slate-200 text-slate-600'}">${item.price} ⭐</button>`
        : equipped
            ? `<button onclick="toggleEquipItem('${item.id}')" class="w-full text-sm font-extrabold px-3 py-2 rounded-xl bg-emerald-500 text-white shadow">✓ Används</button>`
            : `<button onclick="toggleEquipItem('${item.id}')" class="w-full text-sm font-extrabold px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900">Använd</button>`;
    return `<div class="relative flex flex-col items-center gap-1.5 bg-white border-2 ${equipped ? 'border-emerald-400' : 'border-slate-200'} ${premium ? 'shop-item-premium' : ''} rounded-2xl p-3 text-center">
        ${premium ? '<span class="shop-premium-badge">✨ Spex</span>' : ''}
        ${preview}
        <div class="font-bold text-sm text-slate-800">${item.name}</div>
        <div class="text-[11px] text-slate-500 leading-tight min-h-[2em]">${item.desc}</div>
        ${btn}
    </div>`;
}

function renderShopItems() {
    const wrap = document.getElementById('shop-items');
    if (!wrap) return;
    wrap.innerHTML = SLOT_ORDER.map(slot => `
        <div class="col-span-full font-display font-bold text-slate-700 text-sm mt-1">${SLOT_NAMES[slot]}</div>
        ${SHOP_ITEMS.filter(i => i.slot === slot).map(itemCard).join('')}
    `).join('');
    const prev = document.getElementById('shop-owl-preview');
    if (prev) prev.innerHTML = owlSVG(getEquipped(), 'w-full h-full drop-shadow-lg');
    const bal = document.getElementById('shop-balance');
    if (bal) bal.textContent = state.stars;
    const note = document.getElementById('shop-stars-note');
    if (note) note.classList.add('hidden');
}

function fxOverlay(kind, html, duration) {
    const ov = document.createElement('div');
    ov.className = `celebration-fx celebration-${kind}`;
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = html;
    document.body.appendChild(ov);
    setTimeout(() => ov.remove(), duration);
}

function launchConfetti(points) {
    const count = 28 + Math.min(points, 3) * 7;
    const colors = ['#f43f5e', '#f59e0b', '#22c55e', '#38bdf8', '#a78bfa', '#f472b6'];
    let html = '';
    for (let i = 0; i < count; i++) {
        const x = Math.random() * 100;
        const drift = (Math.random() * 28 - 14).toFixed(1);
        const delay = (Math.random() * 0.35).toFixed(2);
        const dur = (1.15 + Math.random() * 0.55).toFixed(2);
        const rot = Math.round(Math.random() * 180);
        const color = colors[i % colors.length];
        html += `<i style="--x:${x.toFixed(1)}vw;--drift:${drift}vw;--delay:${delay}s;--dur:${dur}s;--c:${color};--r:${rot}deg"></i>`;
    }
    fxOverlay('confetti', html, 2300);
}

function launchStarRain(points) {
    const count = 24 + Math.min(points, 3) * 6;
    let html = '';
    for (let i = 0; i < count; i++) {
        const x = Math.random() * 100;
        const drift = (Math.random() * 18 - 9).toFixed(1);
        const delay = (Math.random() * 0.45).toFixed(2);
        const dur = (1.05 + Math.random() * 0.5).toFixed(2);
        const size = (8 + Math.random() * 10).toFixed(1);
        html += `<i style="--x:${x.toFixed(1)}vw;--drift:${drift}vw;--delay:${delay}s;--dur:${dur}s;--size:${size}px"></i>`;
    }
    fxOverlay('star-rain', html, 2200);
}

function launchFireworks(points) {
    const bursts = Math.max(1, Math.min(3, points));
    let html = '';
    for (let b = 0; b < bursts; b++) {
        const x = 22 + Math.random() * 56;
        const y = 18 + Math.random() * 34;
        const hue = Math.floor(Math.random() * 360);
        html += `<b style="--x:${x.toFixed(1)}vw;--y:${y.toFixed(1)}vh;--h:${hue};--delay:${(b * 0.18).toFixed(2)}s"></b>`;
        for (let j = 0; j < 18; j++) {
            const angle = (Math.PI * 2 * j) / 18 + Math.random() * 0.16;
            const dist = 44 + Math.random() * 38;
            const dx = (Math.cos(angle) * dist).toFixed(1);
            const dy = (Math.sin(angle) * dist).toFixed(1);
            const delay = (b * 0.18).toFixed(2);
            html += `<i style="--x:${x.toFixed(1)}vw;--y:${y.toFixed(1)}vh;--dx:${dx}px;--dy:${dy}px;--h:${hue};--delay:${delay}s"></i>`;
        }
    }
    fxOverlay('fireworks', html, 1800);
}

function launchCelebration(id, points = 1) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (id === 'fx-confetti') launchConfetti(points);
    else if (id === 'fx-star-rain') launchStarRain(points);
    else if (id === 'fx-fireworks') launchFireworks(points);
}

let lastCelebrationAt = -Infinity;

export function celebrateReward(points = 1) {
    const fx = inventory().equipped.celebration;
    if (!fx || state.focusMode || document.hidden) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const now = performance.now();
    if (now - lastCelebrationAt < 1200) return;
    lastCelebrationAt = now;
    launchCelebration(fx, points);
}

if (typeof window !== 'undefined') window.matteCelebrate = celebrateReward;

export function openShop() {
    playSound('click');
    let overlay = document.getElementById('starshop-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'starshop-overlay';
        overlay.className = 'fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3';
        overlay.onclick = (e) => { if (e.target === overlay) closeShop(); };
        overlay.innerHTML = `
        <div class="bg-gradient-to-b from-amber-50 to-white rounded-3xl shadow-2xl border-2 border-amber-200 max-w-3xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6">
            <div class="flex items-center justify-between mb-3">
                <h2 class="font-display font-bold text-xl text-amber-900">⭐ Stjärnbutiken</h2>
                <button onclick="closeShop()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 font-bold text-slate-600">✕</button>
            </div>
            <div class="flex items-center gap-4 bg-white/80 border border-amber-200 rounded-2xl p-4 mb-4">
                <div id="shop-owl-preview" class="w-24 h-24 sm:w-28 sm:h-28 shrink-0 animate-bounce-slow"></div>
                <div>
                    <div class="font-bold text-slate-800">Ugglan Olle</div>
                    <div class="text-sm text-slate-600">Handla fina saker för dina stjärnor! Du har <span class="font-bold text-amber-700">⭐ <span id="shop-balance">0</span></span> att shoppa för.</div>
                    <div class="text-xs text-slate-500 mt-1">De spexigaste sakerna är bara för show — de ger inga fördelar i matten.</div>
                    <div id="shop-stars-note" class="hidden mt-1.5 text-sm font-bold text-rose-600"></div>
                </div>
            </div>
            <div id="shop-items" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>
        </div>`;
        document.body.appendChild(overlay);
    }
    renderShopItems();
}

export function closeShop() {
    document.getElementById('starshop-overlay')?.remove();
}

export function initStarShop() {
    inventory();
    applyTheme();
    updateOwl();
}
