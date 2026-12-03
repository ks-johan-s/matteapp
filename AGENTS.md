# MatteÄventyret — agentguide

Statisk vanilla JS-app (ES-moduler), ingen bundler. Deployas som statiska filer
(GitHub Pages). UI-text och kommentarer på svenska.

## Viktigt: Tailwind är förkompilerat

Appen använder INTE längre `cdn.tailwindcss.com` (Play CDN) — det frös sidan vid
långsamma nätverk och kostade ~90% av huvudtrådsarbetet vid laddning. Istället:

- `css/tailwind.css` är en kompilerad fil (committad).
- Efter att ha lagt till/ändrat Tailwind-klasser i `index.html` eller `js/**`:
  kör `npm run build:css` (kräver `npm install` första gången) och committa
  den nya `css/tailwind.css`.
- Bygg aldrig ihop utility-klasser dynamiskt (`'bg-' + color + '-500'`) —
  skannern hittar bara kompletta klass-literaler. Använd hellre en lookup-tabell
  med fulla klassnamn.

## Verifiering

Ingen testinfrastruktur. Verifiera med:

- `node --check` på ändrade js-filer + `git diff --check`
- ad-hoc Playwright-skript mot `python3 -m http.server` (Playwright finns via
  grannprojektets node_modules: `createRequire('.../TryggForms/package.json')`)
- visuell kontroll av skärmdumpar

## Service worker

`sw.js` cachar hela appskalet. Bumpa `CACHE`-versionen vid varje deploy av
ändrade filer, annars ser iPads gamla filer. Samma origin: network-first.
Externa CDN:er (typsnitt): cache-first.

## Kända döda klasser

`backdrop-blur-xs` och `shadow-xs` finns inte i Tailwind v3:s skala — de har
aldrig gjort något (varken med CDN eller statiskt). Lämnas som de är tills
någon städar.
