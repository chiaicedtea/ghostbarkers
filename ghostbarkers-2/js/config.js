// Ghostbarkers 2: settings. Edit the links and rewards here.
export const IG_HANDLE = 'lalacorgi.studios';
export const IG_URL = 'https://www.instagram.com/lalacorgi.studios/';
export const SHOP_URL = 'https://lalacorgi.com/';
export const GAME_URL = 'https://play.lalacorgi.com/ghostbarkers-2/'; // link used by Share
export const DISCOUNT_CODE = 'GHOSTPAW15';   // TODO: replace with a real store code
export const DISCOUNT_LABEL = '15% OFF';     // TODO: match what the code gives

// Saved in the player's browser
export const SAVE_KEY = 'ghostbarkers2_save';

export const LANE_W = 2.35;
export const LANES = [-LANE_W, 0, LANE_W];

// One run: three districts back to back, then the boss. Lengths are in meters.
// gap = meters between obstacle rows, tiers = which pattern difficulties can appear.
export const DISTRICTS = [
  { name: 'MIDTOWN',      sub: 'Bust some ghosts, good pup!',   length: 500, speed: 23, gap: 13.5, tiers: [1],       ghostHp: 0.9 },
  { name: 'TIMES SQUARE', sub: 'New: pink Splitters',           length: 640, speed: 29, gap: 12.8,   tiers: [1, 2],    ghostHp: 1.0 },
  { name: 'CENTRAL PARK', sub: 'New: red Dashers. Watch the lane!', length: 800, speed: 36, gap: 12.2,  tiers: [2, 3], ghostHp: 1.2 },
];
export const PARK_START = DISTRICTS[0].length + DISTRICTS[1].length;
export const BOSS_AT = PARK_START + DISTRICTS[2].length;
export const BOSS_HP = 40;        // seconds of plain beam to melt Meowmallow
export const BOSS_SPEED = 33;
export const GATES_AT = [150, 330, 575, 860, 1210, 1560]; // where the "pick a treat" gates stand

export const HEARTS = 3;
export const BEAM_RANGE = 36;
export const COMBO_TIME = 2.1;    // seconds before a combo runs out
export const ZOOM_TIME = 4.6;     // seconds of Zoomies
export const ZOOM_PER_BUST = 5.5;   // meter is full at 100
export const ZOOM_PER_BONE = 0.5;
export const ZOOM_PER_CLOSE = 6;

// Outfits unlock by total bones collected across all runs
export const OUTFITS = [
  { id: 'classic', name: 'Red Bandana',   bones: 0 },
  { id: 'cabbie',  name: 'Cabbie Pup',    bones: 100 },
  { id: 'party',   name: 'Party Animal',  bones: 450 },
  { id: 'liberty', name: 'Lady Li-bark-ty', bones: 1000 },
  { id: 'slice',   name: 'Pizza Hat',     bones: 1800 },
  { id: 'angel',   name: 'Good Boy Halo', bones: 2900 },
  { id: 'king',    name: 'King of NYC',   bones: 4500 },
];
