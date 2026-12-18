// Service worker – gör appen installerbar och användbar offline.
// Samma origin: cache-först för allt. Det är den enda konsekventa modellen
// för en versionerad app-shell: CACHE bumpas vid varje deploy, filerna är
// immutabla inom sin version, och sidan kan aldrig mixa gammal html med
// nya js-filer. Uppdatering sker via ny sw.js → install → activate →
// controllerchange-reload i index.html.
// Externa CDN (typsnitt): cache med nätverksuppdatering i bakgrunden.
const CACHE = 'matteapp-v160';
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
    // cache:'reload' är avgörande: GitHub Pages svarar med max-age 600,
    // så en vanlig fetch kan leverera upp till 10 minuter gamla filer.
    // Utan detta skulle versionscachen kunna bäddas in med STALE filer
    // från förra deployen — en osynlig versionsmix som aldrig läker.
    e.waitUntil(
        caches
            .open(CACHE)
            .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
            .then(() => self.clients.matchAll({ type: 'window' }))
            .then((cls) => {
                // Är inga sidor öppna kan ingenting vara i flykt — då är
                // omedelbar aktivering helt riskfri och uppdateringen
                // väntar inte på nästa sidladdning.
                if (cls.length === 0) self.skipWaiting();
            })
            .catch(() => {})
    );
    // INGET skipWaiting här! Tidigare aktiverades den nya workern direkt
    // — ofta mitt under en pågående sidladdning — och den gamla workern
    // avlivades medan den fortfarande hade fetch-anrop i flykt. De
    // anropen löstes aldrig, och eftersom ES-moduler laddas som en
    // atomisk graf hängde hela sidan sig. Istället väntar den nya
    // workern tills en färdigladdad sida säger att kusten är klar.
});

// Sidan skickar SKIP_WAITING först när den är helt färdigladdad —
// då har den gamla workern inga anrop i flykt och aktiveringen är säker.
self.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(self.clients.claim());
    // cache-städningen ligger UTANFÖR den kritiska vägen: om en delete
    // hänger sig (det händer i Chromium när cachen har anrop i flykt)
    // ska inte hela aktiveringen lamslås — då svarar ingen worker alls
    // och varje navigering hänger. Gamla cacher städas hellre bort
    // nästa gång än att aktiveringen riskeras.
    caches.keys()
        .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
        .catch(() => {});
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
            // Ren cache-först — INGEN bakgrundsuppdatering av html in i
            // versionscachen. Uppdateringsvägen är: ny sw.js → install →
            // activate → controllerchange-reload → komplett ny version.
            //
            // Två kritiska detaljer mot navigationshängen:
            // 1. Svaret SYNTHETISERAS (nytt Response-objekt). Ett svar
            //    som bär redirect-metadata från en cachad kedja kan hänga
            //    navigeringen i Chromium — och GitHub Pages redirectar
            //    github.io → custom-domän med 301.
            // 2. Vid cache-miss hämtas './index.html' som EN VANLIG
            //    fetch — aldrig fetch(e.request). En fetch av själva
            //    navigeringsrequesten inifrån SW:n kan hänga hela
            //    navigeringen om URL:en redirectar.
            e.respondWith(
                caches
                    .match('./index.html', { ignoreSearch: true })
                    .then((hit) => hit || fetch('./index.html'))
                    .catch(() => fetch('./index.html'))
            );
            return;
        }
        // Cache-först för allt same-origin. Detta ser ut som ett steg
        // bakåt men är den enda konsekventa modellen: eftersom CACHE
        // bumpas vid varje deploy är varje fil immutabel inom sin
        // version, och cache-först garanterar att sidan aldrig mixar
        // gammal HTML med nya js-filer (eller tvärtom). Nätverk är
        // bara reserv för filer som saknas — då sparas de i cachen.
        e.respondWith(
            caches.match(e.request).then(
                (hit) =>
                    hit ||
                    fetch(e.request).then((res) => {
                        if (res && res.ok) {
                            const copy = res.clone();
                            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
                        }
                        return res;
                    })
            )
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
