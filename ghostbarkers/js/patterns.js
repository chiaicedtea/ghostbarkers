// Street layouts. Each string is one row: left, middle, right lane.
// .  empty     b  bones          B  bones in an arc (jump for them)
// C  taxi      k  cone           F  fence          A  fence with bones over it
// g  ghost (kind depends on the district)          D  Dasher     S  Splitter
// M  the round's own moving obstacle: scooter in Chinatown, bumper car in Coney Island
// Taxis must be dodged. Cones, fences and rolling marshmallows can be jumped.
// Every row keeps at least one way through.
export const PATTERNS = {
  1: [
    ['g.b', '.gb', '..b'], ['b.C', 'b..', 'g.C'], ['C.g', '.b.', 'Cb.'], ['k.b', '.kb', 'b.k', 'b..'],
    ['.g.', 'b.b', '.g.'], ['AkA', '...', 'g.g'], ['C.C', '.b.', '.g.'], ['.Cb', '..b', 'Cg.'],
    ['kAk', '.b.', 'g..'], ['g.g', '.b.', '.g.'], ['bC.', 'b..', '.Cg', '..g'], ['..g', '.g.', 'g..', 'b..'],
  ],
  2: [
    ['CbC', '.b.', 'gCg'], ['S.k', 'b.b', 'k.S'], ['AAA', '...', 'gCg'], ['Cg.', '.Cg', 'b.C', 'b..'],
    ['C.C', '.b.', 'CAC', '...'], ['gg.', '..b', '.gg'], ['kSk', '...', 'bCb'], ['.CC', 'b..', 'g.C', '.b.'],
    ['g.C', 'gb.', 'CbS'], ['FAF', '.g.', 'C.C', '.b.'], ['gkg', '.B.', 'g.g'], ['CC.', '..b', '.CC', 'b..'],
  ],
  3: [
    ['D.C', '.b.', 'C.g', '.g.'], ['CAC', '.b.', 'gCg', '...'], ['AAA', 'g.g', 'CbC', '.b.'], ['.CC', 'g..', 'CC.', '..g'],
    ['S.D', '.b.', 'kAk'], ['CgC', '.b.', 'FFF', '...', 'g.g'], ['.D.', 'b.b', 'C.C', '.S.'], ['ggg', '...', 'CbC', '.b.'],
    ['C.C', '.k.', '.B.', 'CgC'], ['kDk', '.b.', '.CC', 'b..'], ['CC.', '..b', 'FAF', 'g..'], ['g.D', 'bC.', 'b.S', 'CC.', '..b'],
  ],
};
// Rounds 2 and 3 mix these in. A scooter races straight at you, a bumper car slides into the free lane beside it.
export const MOVERS = {
  1: [['.M.', 'b.b', '...', 'g.g'], ['M..', '.b.', '..M', '...'], ['C.M', '.b.', 'g..', 'M.C'], ['M.M', '.b.', '...', 'gkg'], ['.Mk', 'b..', '.g.', 'b..'], ['S..', '..M', 'b..', '...']],
  2: [['M..', '...', '..M', '.b.'], ['.M.', '...', 'g.g', '.b.'], ['kM.', '...', 'b.b', '.g.'], ['C.M', '...', '.b.', 'g.g'], ['M..', '.b.', 'S.g', '...'], ['..M', '...', 'M..', 'b..']],
};
