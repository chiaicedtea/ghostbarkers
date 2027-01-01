// Ghostbarkers: settings. Edit the links and rewards here.
export const IG_HANDLE = 'lalacorgi.studios';
export const IG_URL = 'https://www.instagram.com/lalacorgi.studios/';
export const SHOP_URL = 'https://lalacorgi.com/';
export const GAME_URL = 'https://play.lalacorgi.com/ghostbarkers/'; // link used by Share
export const DISCOUNT_CODE = 'GHOSTPAW15';   // TODO: replace with a real store code
export const DISCOUNT_LABEL = '15% OFF';     // TODO: match what the code gives

// The shirt shown on the results card.
// "The Squad", cinematic version, cropped to the print. Square, 480 x 480, see-through background.
// A new picture needs a new file name, because browsers keep the old one for hours.
export const SHIRT_IMG = 'img/squad-shirt.webp';

// 'classic' = the tune from the first game, 'funk' = original street-funk track
export const MUSIC = 'classic';

// Saved in the player's browser
export const SAVE_KEY = 'ghostbarkers2_save';

export const LANE_W = 2.35;
export const LANES = [-LANE_W, 0, LANE_W];

// One run: three districts back to back, then the boss. Lengths are in meters.
// gap = meters between obstacle rows. Keep gap / speed near 0.4 seconds or more, or nobody can react (owner, 2026-12-27).
//  tiers = which pattern difficulties can appear.
export const DISTRICTS = [
  { name: 'MIDTOWN',      sub: 'Bust some ghosts, good pup!',   length: 500, speed: 23, gap: 13.5, tiers: [1],       ghostHp: 0.9 },
  { name: 'TIMES SQUARE', sub: 'New: pink Splitters',           length: 640, speed: 30, gap: 13.5,   tiers: [1, 2, 2],    ghostHp: 1.0 },
  { name: 'CENTRAL PARK', sub: 'New: red Dashers. Watch the lane!', length: 800, speed: 38, gap: 15.5,  tiers: [2, 3], ghostHp: 1.05 },
];
export const PARK_START = DISTRICTS[0].length + DISTRICTS[1].length;
export const BOSS_AT = PARK_START + DISTRICTS[2].length;
export const LEVELS = 3;           // places to open one after the other
export const PERK_MAX = { power: 3, chain: 2 };   // how often each power-up can be picked in one level, once for the others. They start afresh in the next level
export const ZOOM_BOSS = 0.55;     // Zoomies against the giant cat: they always hit, with about 1.5 times the usual strength (it was 4)
export const BOSS_FEED = 45;       // after this many seconds the cat sends no more ghosts and bones, so nobody can stay in the fight to collect points
export const BOSS_HP = 40;        // seconds of plain beam to melt Meowmallow
export const BOSS_SPEED = 33;
export const GATES_AT = [150, 330, 575, 860, 1210, 1560]; // where the "pick a treat" gates stand

export const PADS_AT = [245, 455, 720, 980, 1330];     // steam geysers that launch the corgi into the sky
export const LAP_SPEED = 0.10;    // each level is this much faster than the one before
export const REVIVE_TIME = 8;      // seconds to decide
export const REVIVE_COST = [150, 400, 1000];  // bones for the 1st, 2nd and 3rd heart in one run. After that the price doubles each time (reviveCost)
export const reviveCost = n => REVIVE_COST[n] || REVIVE_COST[REVIVE_COST.length - 1] * 2 ** (n - REVIVE_COST.length + 1);

// Missions: 3 are always active. goal grows every time one is finished.
export const MISSIONS = {
  ghost: { goal: 40, step: 25 }, bone: { goal: 150, step: 100 }, taxi: { goal: 5, step: 4 }, paw: { goal: 3, step: 2 }, up: { goal: 4, step: 3 }, flame: { goal: 20, step: 8, best: true }, cat: { goal: 1, step: 1 },
};
export const MISSION_BONES = 60;

export const HEARTS = 3;
export const BEAM_RANGE = 36;     // meters. It grows with speed, so a ghost can be zapped for at least BEAM_TIME seconds
export const BEAM_TIME = 1.25;
export const BEAM_MAX = 50;
export const COMBO_TIME = 2.5;    // seconds before a combo runs out
export const ZOOM_TIME = 4.6;     // seconds of Zoomies
export const TIP_AHEAD = 1.0;      // the jump reminder shows this many seconds before a cone or fence
export const TIP_CAR = 1.2;        // and the left or right reminder this long before a car
export const REMIND_EVERY = 5;     // when the bar is full and nobody taps, the reminder comes back this often (seconds)
export const REMIND_FOR = 2.6;     // and stays this long
export const ZOOM_PER_BUST = 4.5;     // meter is full at 100
export const ZOOM_PER_BONE = 0.3;
export const ZOOM_PER_CLOSE = 4;
export const ZOOM_PER_LEAP = 1;
export const ZOOM_STEP = 0.15;     // each use in a level makes the next one take 15% longer to fill, up to three times

// Playable dogs, all free from the start. Pictures are in img/<id>.jpg
export const DOGS = [
  { id: 'corgi',    name: 'Corgi',       voice: 1 },
  { id: 'pom',      name: 'Pom Pom',     voice: 1.35 },
  { id: 'frenchie', name: 'Frenchie',    voice: 0.78 },
  { id: 'dachs',    name: 'Doxie',       voice: 0.92 },
];
// Raise this together with RULES in functions/api/scores.js when scoring changes so much that old scores are no longer fair.
export const RULES = 3;
