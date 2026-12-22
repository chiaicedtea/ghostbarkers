# Ghostbarkers: Manhattan Dash — La La Corgi Studios

A single-file browser game (`ghostbarkers/index.html`, Three.js from CDN) made by **La La Corgi Studios** (Instagram: @lalacorgi.studios, domain: lalacorgi.com).

## Purpose
The game exists to **grow the @lalacorgi.studios Instagram** and **drive traffic to the merch store**. Keep it simple and fun for casual players; don't add complexity (no leaderboards, accounts, or friend-challenge links — these were deliberately removed).

## Key design decisions
- The corgi character is named **Ghostbarker** (La La Corgi Studios is the brand, not the character). Keep the corgi cute: big round head, big sparkly eyes, blush, little smile.
- A run opens with a short, skippable close-up of Ghostbarker facing the camera, and each round clear shows Ghostbarker celebrating before the results card.
- The marshmallow boss is a **feline** marshmallow (cat ears, slit-pupil eyes, whiskers, toe beans, curly tail). Keep it a cat.
- Each round adds one new ghost and one blaster power-up: Round 2 = pink **Splitter** ghost (pops into 2 minis) + **Wide Beam** (hits neighboring lanes); Round 3 = red **Charger** ghost (flashes a lane warning, then dashes) + **Chain Lightning** (busts arc to 2 nearby ghosts). Upgrades last 5s and reset each round.
- **One blaster boost per round** (`boost` in `ROUNDS`): Overcharge in R1, Wide Beam in R2, Chain Lightning in R3. Shield, 2X Frenzy and Med-Bone appear in every round. Each round's boost drops twice for sure (`BOOST_DROP_TIMES`: in the player's lane at 5s, in a random lane at 18s), plus random drops. Tunables live in each `ROUNDS` entry (`splitterChance`, `chargerChance`, `boost`, `powerups`, `intro`).
- End screen shows **1–3 stars**: lose in Round 1 = 1★, lose in Round 2 or 3 = 2★, clear all 3 rounds = 3★.
- **3 stars unlocks a merch discount code** (tap to copy). Fewer stars shows a locked teaser.
- End screen buttons: Shop Merch, Follow La La (Instagram), Play Again, Share, Main Menu.
- Share text includes the player's score/stars and tags @lalacorgi.studios; plain link, no challenge params.
- First-time players get a short "how to play" demo after the intro (a corgi paw swipes ◀ ▶, taps, swipes ▲ while Ghostbarker copies it). Shown once per browser (localStorage `ghostbarkers_lalacorgi_tutorial_seen`), skippable after 1.2s. Clear that key to see it again.
- Personal best is stored in the browser's localStorage (`ghostbarkers_lalacorgi_best`).

## Settings to edit (top of the `<script>` in ghostbarkers/index.html)
- `IG_URL`, `IG_HANDLE`
- `SHOP_URL` — the merch store (https://lalacorgi.com)
- `GAME_URL` — the link Share always uses (https://play.lalacorgi.com/ghostbarkers/), so previews and old addresses still share the real site
- `DISCOUNT_CODE` / `DISCOUNT_LABEL` — **still placeholders** (`GHOSTPAW15`, `15% OFF`); must match a real code created in the store
- Shop links automatically get `utm_source=ghostbarkers_game` tags for analytics.

## Working across two computers
The project lives at `C:\LaLaCorgi\Games` on each computer and syncs through GitHub.
- Repo: https://github.com/chiaicedtea/ghostbarkers (public, account `chiaicedtea`)
- Site layout (multi-game hub): the repo root `index.html` is the La La Corgi Studios games landing page; each game lives in its own folder (Ghostbarkers is in `ghostbarkers/`), shared images in `assets/`. Links in the landing page are relative so it works at any address.
- Hosting: Cloudflare Pages at https://play.lalacorgi.com/ (game at https://play.lalacorgi.com/ghostbarkers/). Cloudflare settings: no build command, output directory `/`, deploys from `main`.
- Old GitHub Pages address https://chiaicedtea.github.io/ghostbarkers/ now shows the landing page; the game there is at /ghostbarkers/ghostbarkers/.
- Second-computer setup steps: `SETUP-OTHER-COMPUTER.md`
- Start of a session: pull the latest from GitHub.
- End of a session: commit and push.
- The site is published from the `main` branch (Cloudflare Pages redeploys on every push).

## When editing
- Make targeted edits; the owner wants everything else in the game kept as-is.
- Test in a browser (desktop and phone width) before calling a change done.

## Ghostbarkers 2 (`ghostbarkers-2/`)
A from-scratch sequel in its own folder. The original game in `ghostbarkers/` is untouched. No build step: plain ES modules, with Three.js r188 and the fonts stored in the repo.
- **The run (about 85 seconds):** Midtown, Times Square, Central Park, then the boss, with no menus in between. 3 lanes, 3 hearts.
- **Controls:** swipe to change lane, swipe up to jump, tap for Zoomies. The blaster fires by itself when a ghost is lined up. Taxis must be dodged and block shots; everything low can be jumped.
- **Hooks:** combo multiplier (up to x8), "Close one!" bonus for late taxi dodges, treat gates (pick 1 of 3 upgrades, kept for the run), Zoomies (fill the meter, tap, smash everything), golden ghost, bones that unlock outfits.
- **Boss:** Meowmallow, a giant marshmallow cat with a s'more hat. Keep it a cat. It toasts as it takes damage.
- **Stars:** lose in Midtown = 1, lose later = 2, beat Meowmallow = 3 and the merch code.
- **Settings:** `js/config.js` (links, discount code, speeds, difficulty, outfits). Obstacle layouts: `js/patterns.js`.
- Files: `engine.js` rendering, `mesher.js` sculpting, `models.js` characters and props, `city.js` New York, `fx.js` effects, `audio.js` original music and sounds, `game.js` rules and screens.
- Saved in the browser under `ghostbarkers2_save`. Delete that key to see the first-run lesson again.
- Music, boss and names are original on purpose. Don't copy film themes or characters into it.
