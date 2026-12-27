# Wiem! 🎄

Rodzinny quiz na TV i telefony, inspirowany planszówką iKNOW. 1–10 graczy, 92 pytania w 15 kategoriach.

## Uruchomienie na laptopie (Node.js 18+, bez instalowania paczek)

```
node server.mjs
```

Otworzy się ekran TV (`http://localhost:3000`). Telefony w tym samym Wi-Fi skanują kod QR.

- Zły adres przy kodzie QR: `JOIN_ORIGIN=http://192.168.1.25:3000 node server.mjs`
- Zajęty port: `PORT=3001 node server.mjs`

## Bez instalacji: GitHub Pages

Settings → Pages → Deploy from a branch → ta gałąź, folder `/ (root)`. Telefony łączą się wtedy przez PeerJS (potrzebny internet).

## Sterowanie na TV

Spacja: dalej. P: pauza. F: pełny ekran. W poczekalni kliknięcie gracza go usuwa. Odświeżenie strony nie przerywa gry.

## Pliki

- `js/questions.js`: pytania, tu dopisujcie własne
- `js/game.js`: zasady i punktacja
- `js/tv.js`, `js/phone.js`: ekrany
- `js/net.js`, `server.mjs`: połączenie

Testy: `npm test`
