// Service worker – gör appen installerbar och användbar offline.
// Samma origin: nät först (färska filer), cache som reserv (offline).
// Externa CDN (Tailwind, Google Fonts): visa cache direkt, uppdatera i bakgrunden.
const CACHE = 'matteaventyr-v111';
const SHELL = [
    './',
    './index.html',
    './css/style.css',
    './css/tailwind.css',
    './manifest.webmanifest',
    './icon-180.png',
    './icon-192.png',
    './icon-512.png',
    './favicon.svg',
    './favicon-32.png',
    './js/main.js',
    './js/core.js',
    './js/utils.js',
    './js/hints.js',
    './js/visuals.js',
    './js/sheets.js',
    './js/navigation.js',
    './js/scratchpad.js',
    './js/mult-table.js',
    './js/levels.js',
    './js/demo.js',
    './js/quiz.js',
    './js/modules/addsub.js',
    './js/modules/mult.js',
    './js/modules/div.js',
    './js/modules/seq.js',
    './js/modules/algo.js',
    './js/modules/scale.js',
    './js/modules/frac.js',
    './js/modules/combo.js',
    './js/modules/decimal.js',
    './js/modules/length.js',
    './js/modules/volweight.js',
    './js/modules/clock.js',
    './js/modules/conn.js',
    './js/modules/shop.js',
    './js/modules/geo.js',
    './js/modules/chart.js',
    './js/modules/avg.js',
    './js/modules/word.js',
    './js/modules/np6.js',
    './js/modules/npd.js',
    './js/modules/prob.js',
    './js/battle.js',
    './js/starshop.js',
    './js/owl.js',
    './js/olle.js',
    './js/playfirst.js',
    './js/runner.js',
    './js/tour.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);
    // chrome-extension:// och andra interna scheman — aldrig vår affär
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

    if (url.origin === location.origin) {
        // Navigeringsdokumentet: svara från cache direkt och uppdatera i bakgrunden.
        // Nätverksförst här är livsfarligt: github.io-adressen redirectar (301)
        // till custom-domänen, och en redirect in i SW-scopen kan hänga hela
        // navigeringen i Chromium. Med cache-först finns inget nätverk kvar i
        // den kritiska vägen — och eftersom CACHE bumpas vid varje deploy
        // blir första besöket efter uppdatering ändå färskt.
        if (e.request.mode === 'navigate') {
            e.respondWith(
                caches.match('./index.html').then((hit) => {
                    const fetched = fetch(e.request)
                        .then((res) => {
                            if (res && res.ok) {
                                const copy = res.clone();
                                caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
                            }
                            return res;
                        })
                        .catch(() => hit);
                    return hit || fetched;
                })
            );
            return;
        }
        e.respondWith(
            fetch(e.request)
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => caches.match(e.request))
        );
    } else {
        // Externt: cacha bara kända CDN:er vi faktiskt använder (typsnitt).
        // Allt annat — inte minst webbläsartilläggs script — lämnas helt
        // utanför SW:n. Att försöka cacha dem kastar och kan störa dem.
        const KNOWN_CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
        if (!KNOWN_CDN.includes(url.hostname)) return;
        e.respondWith(
            caches.match(e.request).then((hit) => {
                const fetched = fetch(e.request)
                    .then((res) => {
                        if (res && (res.ok || res.type === 'opaque')) {
                            const copy = res.clone();
                            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
                        }
                        return res;
                    })
                    .catch(() => hit);
                return hit || fetched;
            })
        );
    }
});
