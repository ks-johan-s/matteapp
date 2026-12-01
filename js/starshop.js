/* =============================================================
   STJÄRNBUTIKEN — spenderbara stjärnor, kosmetiska belöningar
   Köp accessoarer till ugglan Olle och teman till appen.
   Innehåll spärras aldrig — detta är ren belöning.
============================================================== */
import { state, saveState, playSound } from './core.js';
import { owlSVG } from './owl.js';

export const SHOP_ITEMS = [
    { id: 'hat-party',      slot: 'hat',     name: 'Partyhatt',       price: 15, desc: 'För mattegenier som firar!' },
    { id: 'neck-bowtie',    slot: 'neck',    name: 'Röd rosett',      price: 15, desc: 'Så stilig!' },
    { id: 'glasses-round',  slot: 'glasses', name: 'Professorsglasögon', price: 20, desc: 'Klokskap i glas och stål.' },
    { id: 'neck-scarf',     slot: 'neck',    name: 'Randig halsduk',  price: 25, desc: 'Mysig på kvällspasset.' },
    { id: 'hat-wizard',     slot: 'hat',     name: 'Trollkarlshatt',  price: 30, desc: 'Matte är magi!' },
    { id: 'theme-sunset',   slot: 'theme',   name: 'Tema: Solnedgång', price: 35, desc: 'Varmare färger i hela appen.' },
    { id: 'theme-forest',   slot: 'theme',   name: 'Tema: Skogen',    price: 35, desc: 'Friska gröna toner.' },
    { id: 'theme-candy',    slot: 'theme',   name: 'Tema: Godisbutik', price: 35, desc: 'Rosa och lila drömmar.' },
    { id: 'glasses-star',   slot: 'glasses', name: 'Stjärnglasögon',  price: 40, desc: 'För riktiga superstjärnor.' },
    { id: 'neck-medal',     slot: 'neck',    name: 'Guldmedalj',      price: 50, desc: 'Mästarens metall.' },
    { id: 'hat-crown',      slot: 'hat',     name: 'Guldkrona',       price: 60, desc: 'Kungligt räknekunskap.' },
    { id: 'hat-grad',       slot: 'hat',     name: 'Studentmössa',    price: 80, desc: 'Den tuffaste utmaningen!' },
];

const SLOT_NAMES = { hat: '🎩 Hattar', glasses: '👓 Glasögon', neck: '🎀 Hals & bröst', theme: '🎨 App-teman' };

function inventory() {
    if (!state.inventory) state.inventory = { owned: [], equipped: { hat: null, glasses: null, neck: null, theme: null } };
    if (!state.inventory.equipped) state.inventory.equipped = { hat: null, glasses: null, neck: null, theme: null };
    return state.inventory;
}

export function getEquipped() {
    const eq = inventory().equipped;
    return { hat: eq.hat, glasses: eq.glasses, neck: eq.neck };
}

export function updateOwl() {
    const el = document.getElementById('header-owl');
    if (el) el.innerHTML = owlSVG(getEquipped(), 'w-full h-full');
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

function itemCard(item) {
    const inv = inventory();
    const owned = inv.owned.includes(item.id);
    const equipped = inv.equipped[item.slot] === item.id;
    const afford = state.stars >= item.price;
    const preview = item.slot === 'theme'
        ? `<div class="w-16 h-16 rounded-2xl shadow-inner shop-theme-prev-${item.id.replace('theme-', '')}"></div>`
        : `<div class="w-16 h-16">${owlSVG({ [item.slot]: item.id }, 'w-full h-full drop-shadow')}</div>`;
    const btn = !owned
        ? `<button onclick="buyShopItem('${item.id}')" class="btn-3d w-full text-sm font-extrabold px-3 py-2 rounded-xl ${afford ? 'bg-amber-400 text-amber-950' : 'bg-slate-200 text-slate-500'}">${item.price} ⭐</button>`
        : equipped
            ? `<button onclick="toggleEquipItem('${item.id}')" class="w-full text-sm font-extrabold px-3 py-2 rounded-xl bg-emerald-500 text-white shadow">✓ Används</button>`
            : `<button onclick="toggleEquipItem('${item.id}')" class="w-full text-sm font-extrabold px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-300 text-sky-900">Använd</button>`;
    return `<div class="flex flex-col items-center gap-1.5 bg-white border-2 ${equipped ? 'border-emerald-400' : 'border-slate-200'} rounded-2xl p-3 text-center">
        ${preview}
        <div class="font-bold text-sm text-slate-800">${item.name}</div>
        <div class="text-[11px] text-slate-500 leading-tight min-h-[2em]">${item.desc}</div>
        ${btn}
    </div>`;
}

function renderShopItems() {
    const wrap = document.getElementById('shop-items');
    if (!wrap) return;
    const slots = ['hat', 'glasses', 'neck', 'theme'];
    wrap.innerHTML = slots.map(slot => `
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

export function openShop() {
    playSound('click');
    let overlay = document.getElementById('starshop-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'starshop-overlay';
        overlay.className = 'fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3';
        overlay.onclick = (e) => { if (e.target === overlay) closeShop(); };
        overlay.innerHTML = `
        <div class="bg-gradient-to-b from-amber-50 to-white rounded-3xl shadow-2xl border-2 border-amber-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6">
            <div class="flex items-center justify-between mb-3">
                <h2 class="font-display font-bold text-xl text-amber-900">⭐ Stjärnbutiken</h2>
                <button onclick="closeShop()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 font-bold text-slate-600">✕</button>
            </div>
            <div class="flex items-center gap-4 bg-white/80 border border-amber-200 rounded-2xl p-4 mb-4">
                <div id="shop-owl-preview" class="w-24 h-24 sm:w-28 sm:h-28 shrink-0 animate-bounce-slow"></div>
                <div>
                    <div class="font-bold text-slate-800">Ugglan Olle</div>
                    <div class="text-sm text-slate-600">Handla fina saker för dina stjärnor! Du har <span class="font-bold text-amber-700">⭐ <span id="shop-balance">0</span></span> att shoppa för.</div>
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
