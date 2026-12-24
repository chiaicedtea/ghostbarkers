# Ghostbarkers — La La Corgi Studios

**Two games live here.** `ghostbarkers/` is the new game that everyone sees (section "The new Ghostbarkers" below). `ghostbarkers-classic/` is the first one, Manhattan Dash: still playable, not linked from the games page (owner chose this, 2026-12-23). The sections up to "Settings to edit" are about the first game.

Manhattan Dash is a single-file browser game (`ghostbarkers-classic/index.html`, Three.js from CDN) made by **La La Corgi Studios** (Instagram: @lalacorgi.studios, domain: lalacorgi.com).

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

## Settings to edit (top of the `<script>` in ghostbarkers-classic/index.html)
- `IG_URL`, `IG_HANDLE`
- `SHOP_URL` — the merch store (https://lalacorgi.com)
- `GAME_URL` — the link Share always uses (https://play.lalacorgi.com/ghostbarkers-classic/), so previews and old addresses still share the real site
- `DISCOUNT_CODE` / `DISCOUNT_LABEL` — **still placeholders** (`GHOSTPAW15`, `15% OFF`); must match a real code created in the store
- Shop links automatically get `utm_source=ghostbarkers_game` tags for analytics.

## Working across two computers
The project lives at `C:\LaLaCorgi\Games` on each computer and syncs through GitHub.
- Repo: https://github.com/chiaicedtea/ghostbarkers (public, account `chiaicedtea`)
- Site layout (multi-game hub): the repo root `index.html` is the La La Corgi Studios games landing page; each game lives in its own folder (Ghostbarkers is in `ghostbarkers/`, the first version in `ghostbarkers-classic/`), shared images in `assets/`. Links in the landing page are relative so it works at any address.
- Hosting: Cloudflare Pages at https://play.lalacorgi.com/ (game at https://play.lalacorgi.com/ghostbarkers/). Cloudflare settings: no build command, output directory `/`, deploys from `main`.
- Old GitHub Pages address https://chiaicedtea.github.io/ghostbarkers/ now shows the landing page; the game there is at /ghostbarkers/ghostbarkers/.
- Second-computer setup steps: `SETUP-OTHER-COMPUTER.md`
- Start of a session: pull the latest from GitHub.
- End of a session: commit and push.
- The site is published from the `main` branch (Cloudflare Pages redeploys on every push).

## When editing
- Make targeted edits; the owner wants everything else in the game kept as-is.
- Test in a browser (desktop and phone width) before calling a change done.

## The new Ghostbarkers (`ghostbarkers/`)
Players see it as just **Ghostbarkers**: the first game never went out on Instagram, so the owner dropped the "2" (2026-12-23). A from-scratch game in its own folder. It was built in `ghostbarkers-2/`; `_redirects` sends that old address to the new one. No build step: plain ES modules, with Three.js r188 and the fonts stored in the repo.
- **Brief from the owner (2026-12-22):** an absolute hook, for an international audience. Use icons and numbers, not English words. Keep the first game's tune. Keep the proton pack big and obvious. A live worldwide scoreboard is wanted here (this replaces the "no leaderboards" rule above for version 2 only).
- **The run (about 85 seconds):** Midtown, Times Square, Central Park, then the boss, with no menus in between. 3 lanes, 3 hearts. Beating the boss opens the next round: a new part of the city, faster, tougher, score kept.
- **Rounds** (owner chose new places after the boss over a longer first run, 2026-12-23): each has three areas, its own moving obstacle and its own boss trick. After round 3 they start again, faster (`placeOf`).
  1. Midtown, Times Square, Central Park.
  2. Chinatown, its night market, the Brooklyn Bridge. Scooters honk and race down a lit lane. The cat wears a gold lucky coin and throws curveballs: both lanes light up.
  3. Coney Island, the rides, the pier. Bumper cars slide between two lanes, ice cream vans stand in for taxis. The cat wears star sunglasses, leaps, and its landing sends a wave to jump (two waves when it is angry).
  - Scenery is in `js/places.js`, built only when a player gets there. Moods are `THEMES` in `js/city.js`, moving obstacles `roll` in `js/game.js`, their layouts `MOVERS` in `js/patterns.js`. On a preview address (not on play.lalacorgi.com) add `?round=2` or `?round=3` to start there.
- **Levels** (owner, 2026-12-23): the three places show as level icons on the menu and the results card. Level 2 opens when the giant cat is beaten in level 1, level 3 when it is beaten in level 2; before that they carry a lock. An open level can be started straight from its icon, and the menu shows that place. This is the only thing in the game that is locked. Code: `openNext`, `levelRows`, `pickLevel` in `js/game.js`; saved as `level` (furthest open) and `lvl` (picked).
- **View:** the camera sits high behind the dog, in the run and the boss fight, so the dog never hides what is coming (owner, 2026-12-22). Big banner icons stay near the top for the same reason.
- **Controls:** swipe to change lane, swipe up to jump, tap for Zoomies. The blaster fires by itself when a ghost is lined up. Taxis must be dodged and block shots; everything low can be jumped.
- **Hooks:** combo multiplier (up to x8), late-dodge bonus, power-ups on three floating dog tags (pick 1 of 3; not a wall, the owner wants to see past them), named in words at the top about 2.6 seconds ahead (no slow motion: the owner found it distracting, 2026-12-23), with a clear road before them, a combo that makes the blaster bigger and changes its colour, giant-corgi Zoomies, sky-jump pads with bone trails, golden ghost, second chances paid with bones, 3 missions always active, and the next player on the scoreboard shown as a chase marker.
- **Characters:** Corgi the corgi (the owner renamed it from Ghostbarker for this game, 2026-12-22) (default), Pom Pom the Pomeranian, Frenchie the French bulldog and Doxie the dachshund with brass goggles. All free from the start; the owner does not want dogs or outfits to unlock. They play exactly the same, so scores stay fair. Names and bark pitch are in `DOGS` in `js/config.js`, looks are in `DOGS`, `HEADS` and `TAILS` in `js/models.js`, menu portraits are `img/<id>.jpg` (re-render them if a dog's look changes).
- **Uniform** follows the owner's cartoon artwork (creative liberty allowed on pack and jumpsuit): khaki jumpsuit with wide collar and chest fluff, front zip, slanted pockets, rolled cuffs, buckled straps; dark proton pack with antenna, gauges and ribbed hoses; badge of a white **cat ghost** in a red no-entry ring. No dog wears trousers: the jumpsuit ends before the hips and the hind legs show bare fur (owner, 2026-12-22).
- **Dog look** (owner, 2026-12-22): match the owner's cartoon artwork. Flat painted coats with crisp markings, soft pointed tufts, a dark ink outline (`inkMaterial`), two-tone shading (`TOON`), big dark eyes with a warm lower edge and one round highlight, small nose, small curved smile. The owner rejected realistic shell fur, a too-cute look (blush, lashes, tongue out) and a gritty one (fangs, angry brows). The world matches the dogs: the cat and every obstacle share the ink outline (`INKED`, `makeInk`) and two-tone shading, and the dogs pick up the district's neon colour on their edges. The city is dark and wet. Losing is not sad: the dog shakes its head, then stands ready to go again (`lose` pose).
- **Ghosts:** every one is a cat ghost (owner, 2026-12-23): ears, slit eyes, whiskers, paw pads, curling tail. Differences are in `CATS` in `js/models.js`; the golden one is a waving lucky cat. The ghost icon has ears too.
- **Boss:** Meowmallow, a giant white marshmallow cat with stacked puffy rolls, a s'more hat, red collar and bell. Keep it a cat. The owner rejected a striped, fanged version (2026-12-22). It toasts as it takes damage. In a run it stays hidden in Midtown, rises over the horizon with a meow when Times Square begins (owner, 2026-12-23), then comes closer. It strolls around the skyline until the fight (`prowl` in `js/game.js`); its steps match the distance covered, so the feet never slide. In the fight the camera sits high so rolling marshmallows are never hidden behind the dog, and their lane stays lit until they pass. When beaten it is sucked into a ghost trap (owner, 2026-12-22): the dog throws the trap, the doors open, the cat stretches and swirls in, the doors snap shut, and the trap sits rattling beside the dog on the win screen. Timing is `TRAP` in `js/game.js`, the stretch is `USE_SUCK` in `js/engine.js`.
- **Playing screen:** only what helps while running: hearts, score, combo, bones, progress or boss health, Zoomies bar. The next player on the scoreboard shows only once within reach. Upgrades and missions are on the pause screen. Sizes scale with `--s` in `style.css`.
- **First-timers:** bones and the Zoomies bar appear once there is something to count, missions show on the menu from the second visit, hints sit under the dog (real keys on a computer, a swiping paw on touch), an arrow points at the boss for anyone who has never won, and leaving pause counts 3, 2, 1.
- **City dressing:** shop fronts are one drawn picture sheet (`shopAtlas` in `js/city.js`, no words), with awnings and lit plants. Central Park has blossom trees, lanterns over the road, dog statues and flower beds. No lanterns in the boss fight.
- **Speed on phones:** it is a fast game, so 60 frames per second comes before extra effects (owner, 2026-12-23). Add `?fps` to the address to see the frame rate on a device. Street props use a light material (`propMaterial`), `C.cull` only sends what the camera can see, the sky is drawn last, small props and ink lines are left out of the street reflection, and `adapt` in `js/engine.js` lowers the picture quality when frames take over 18.6 ms. Keep new props under about 1,000 triangles.
- **Results card:** the dog always stays in view above or beside it (`cardGap`). The merch corner says "Get a Ghostbarkers T-shirt, 15% off" in the player's language (owner asked for words, 2026-12-23), with the shirt (`SHIRT_IMG`) and the shop link. The code shows after beating the boss; before that a lock says to beat the giant cat. The shirt is "The Squad", cinematic version, from the owner's picture.
- **Buying a heart** (owner, 2026-12-23, it wasn't clear before): after losing with enough bones, the screen asks "Keep going?", shows the bones saved, a +1 heart with an 8 second ring and one button, "Buy a heart" with its price. The results card after a loss shows how close the saved bones are to a heart (`saveRow`), because players without enough bones never see the offer. Words are in `js/words.js`.
- **Stars:** lose in Midtown = 1, lose later = 2, beat Meowmallow = 3 and the merch code.
- **Difficulty** (measured with the bot, 2026-12-23, 24 to 48 runs a level): wins without a second chance are about 40% slow, 60% average, 80% sharp; with one second chance 60%, 70%, 95%. A second chance costs 150 bones and gives 1 heart, because the cheaper one (50 bones, 2 hearts) let 9 of 10 players win. Real people do worse than the bot. Started from its icon, an average bot run beats level 2 about 57% of the time and level 3 about 43% (30 runs each); carried on from the level before, with power-ups, about 70% and 60%.
- **Settings:** `js/config.js` (links, discount code, `MUSIC`, speeds, difficulty, pads, missions, dogs). Obstacle layouts: `js/patterns.js`. Picture quality is measured while loading and on the menu, so a run never starts with a stutter. Add `?q=0`, `1` or `2` to the address to fix it for testing.
- Files: `engine.js` rendering, `mesher.js` sculpting, `models.js` characters and props, `city.js` New York, `places.js` rounds 2 and 3, `fx.js` effects, `audio.js` sounds and the alternative funk track, `tune.js` the first game's tune, `icons.js` every icon, `board.js` scoreboard screen, `game.js` rules and screens.
- **On-screen text:** the title, studio name, dog names, player names, numbers, the discount code, and the few words in `js/words.js` (power-ups, players beaten, T-shirt offer, buying a heart). The owner asked for words on power-ups (2026-12-23); they are shown in the player's own language (19 languages, machine-written, `?lang=ja` to test one). Everything else stays icons. The one exception on the street is the neon "La La Corgi Studios" sign, which the owner wants seen during the run (`brandAtlas` in `js/city.js`). All other street signs are pictures, never words (doghouse = hotel, pizza slice = pizza; `PIC` in `js/city.js`). Anything new needs an icon plus an `aria-label`.
- **Every update: raise the `?v=` number everywhere in `ghostbarkers/index.html`** (and list any new `js/` file in its import map). Browsers keep files for up to 4 hours on play.lalacorgi.com. On 2026-12-23 a phone mixed old and new files, and the owner saw "needs WebGL 2". If the start still fails while 3D works, `startFailed` fetches every file again and restarts once.
- Saved in the browser under `ghostbarkers2_save`. Delete that key to see the first-run lesson again.

### Worldwide scoreboard (`functions/api/scores.js`)
- A Cloudflare Pages Function with the D1 database `ghostbarkers` bound as `DB` for production and preview (set up 2026-12-22). Tables create themselves. Without the binding the game hides the scoreboard and plays normally.
- Players are a country flag and the dog they picked, shown by its name, until they type a name of their own (owner, 2026-12-23). A gold "Add your name" tag points to the box. Names are optional, up to 12 letters in any alphabet, on the results card and in the scoreboard; an empty box goes back to the dog. The three numbers in `name` are left over from the earlier emoji names and are not shown. No IP addresses are stored.
- Names are public, so the server checks each one (`functions/_names.js`, word list in `functions/_words.js`): no links, symbols, long numbers, rude words in 25 languages, or posing as the studio. A refused name shakes and turns red. A score is never lost over a refused name. A filter can't catch everything: to blank one, run `UPDATE scores SET nick = '' WHERE nick = 'the name';` in the database's Console, and add the word to `MISSING`.
- "You beat 72% of players" comes from the `spread` table (players per score band, all-time board), so it stays cheap. It appears once 5 other players have scores. Deleting scores by hand does not update it.
- Two boards: this week (restarts Monday 00:00 UTC) and all time. Top 50 shown.
- Scores need a signed ticket from the start of the run and must be possible for the time played. This stops casual cheating, not a determined cheater. To remove a score, open the database's Console in Cloudflare and run `DELETE FROM scores WHERE score > 1000000;` with a suitable number.
- Only `play.lalacorgi.com` writes to the real boards. Every other address uses boards named `test-...`.
- If the scoring changes a lot, revisit `MAX_PER_SECOND`. If dogs are added, update `DOGS` there too.
- Run locally: `npx wrangler pages dev . --d1 DB`.
