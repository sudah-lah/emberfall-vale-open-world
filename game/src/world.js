// Emberfall Vale — deterministic world generation (pure, no DOM).
export const TILE = 32;
export const W = 128;
export const H = 96;

export const T = {
  GRASS: 0, FOREST: 1, SAND: 2, WATER: 3, SNOW: 4, MOUNTAIN: 5,
  PATH: 6, VILLAGE: 7, RUIN: 8, BRIDGE: 9, FLOWERS: 10, DEEP: 11,
};

export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, seed) {
  return noise(x, y, seed) * 0.6 + noise(x * 2.1, y * 2.1, seed + 7) * 0.28 +
    noise(x * 4.3, y * 4.3, seed + 13) * 0.12;
}

const px = (t) => t * TILE + TILE / 2;

export const ZONES = [
  { name: "Emberfall Village", x: px(76), y: px(50), r: 12 * TILE },
  { name: "Whisperwood Forest", x: px(28), y: px(28), r: 17 * TILE },
  { name: "Lake Lumen", x: px(34), y: px(70), r: 15 * TILE },
  { name: "Sunmeadow", x: px(60), y: px(74), r: 15 * TILE },
  { name: "Ruins of the Old Vale", x: px(15), y: px(50), r: 12 * TILE },
  { name: "Frostpeak Pass", x: px(64), y: px(12), r: 15 * TILE },
  { name: "Emberfall Vale", x: px(64), y: px(48), r: 9999 },
];

export function zoneAt(x, y) {
  for (const z of ZONES) {
    const dx = x - z.x, dy = y - z.y;
    if (dx * dx + dy * dy < z.r * z.r) return z.name;
  }
  return "Emberfall Vale";
}

export function genWorld(seed = 20261224) {
  const rng = mulberry(seed);
  const tiles = new Uint8Array(W * H);
  const idx = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const elev = fbm(x / 16, y / 16, seed) + Math.max(0, (26 - y) / 26) * 0.55;
      const moist = fbm(x / 13 + 40, y / 13 + 40, seed + 99);
      let t = T.GRASS;
      // Lake Lumen (ellipse) + river running north from it
      const lakeD = ((x - 34) / 16) ** 2 + ((y - 70) / 9.5) ** 2;
      const riverX = 47 + Math.sin(y / 8.5) * 3.5;
      const onRiver = Math.abs(x - riverX) < 1.6 && y > 14 && y < 68;
      if (lakeD < 0.72 || (onRiver && Math.abs(x - riverX) < 0.9)) t = T.DEEP;
      else if (lakeD < 1 || onRiver) t = T.WATER;
      else if (lakeD < 1.35 || (Math.abs(x - riverX) < 2.6 && y > 14 && y < 68)) t = T.SAND;
      else if (y < 15 + fbm(x / 9, 3, seed + 5) * 6) {
        // snowy everywhere up north; only the pass corridor stays free of peaks
        t = elev > 0.86 && Math.abs(x - 64) > 4 ? T.MOUNTAIN : T.SNOW;
      } else if (elev > 0.98 && y < 30) t = T.MOUNTAIN;
      else if (moist > 0.58 && x < 62) t = T.FOREST;
      else if (moist > 0.66 && x >= 92 && y < 44) t = T.FOREST;
      else if (hash2(x, y, seed + 31) > 0.93 && y > 44) t = T.FLOWERS;
      tiles[idx(x, y)] = t;
    }
  }

  const set = (x, y, t) => { if (inB(x, y)) tiles[idx(x, y)] = t; };
  const carvePath = (x0, y0, x1, y1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / steps);
      const y = Math.round(y0 + ((y1 - y0) * i) / steps);
      for (const [dx, dy] of [[0, 0], [0, 1]]) {
        const cur = tiles[idx(x + dx, y + dy)];
        if (cur === T.WATER || cur === T.DEEP) set(x + dx, y + dy, T.BRIDGE);
        else if (cur !== T.MOUNTAIN) set(x + dx, y + dy, T.PATH);
      }
    }
  };

  // Village ground + ruins floor
  for (let y = 42; y < 59; y++) for (let x = 66; x < 87; x++) {
    if (tiles[idx(x, y)] !== T.WATER && tiles[idx(x, y)] !== T.DEEP) set(x, y, T.VILLAGE);
  }
  for (let y = 43; y < 58; y++) for (let x = 7; x < 24; x++) set(x, y, T.RUIN);

  carvePath(76, 50, 18, 50);   // village -> ruins (crosses river on a bridge)
  carvePath(74, 54, 46, 66);   // village -> lake shore
  carvePath(70, 46, 64, 16);   // village -> Frostpeak pass
  carvePath(72, 56, 60, 72);   // village -> Sunmeadow
  carvePath(64, 16, 64, 8);    // into the snow
  // Sana's fishing camp: a sandy shore clearing on Lake Lumen's east bank
  for (let y = 62; y <= 67; y++) for (let x = 44; x <= 48; x++) {
    const cur = tiles[idx(x, y)];
    if (cur === T.WATER || cur === T.DEEP) set(x, y, T.SAND);
  }

  // Props: trees, rocks, flowers, pillars, lamps
  const props = [];
  const clearSpots = [
    [76, 52], [74, 49], [79, 49], [46, 66], [18, 50], [64, 10], [60, 72], [76, 55],
    // every pickup spot stays reachable (no tree/rock may spawn on top of it)
    [44, 60], [30, 40], [24, 50], [64, 30], [46, 64], [40, 60], [52, 66],
    [26, 62], [36, 38], [58, 78], [88, 66], [15, 47], [64, 18], [96, 70],
  ];
  const nearClear = (x, y) => clearSpots.some(([cx, cy]) => Math.abs(cx - x) < 3 && Math.abs(cy - y) < 3);
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const t = tiles[idx(x, y)];
      const r = rng();
      if (nearClear(x, y)) continue;
      if (t === T.FOREST && r < 0.42) props.push({ x: px(x), y: px(y), type: "tree", r: 11, solid: true, v: rng() });
      else if (t === T.GRASS && r < 0.035) props.push({ x: px(x), y: px(y), type: "tree", r: 11, solid: true, v: rng() });
      else if (t === T.SNOW && r < 0.16) props.push({ x: px(x), y: px(y), type: "pine", r: 11, solid: true, v: rng() });
      else if ((t === T.GRASS || t === T.SNOW || t === T.RUIN) && r > 0.985)
        props.push({ x: px(x), y: px(y), type: "rock", r: 12, solid: true, v: rng() });
      else if (t === T.FLOWERS && r < 0.5)
        props.push({ x: px(x), y: px(y), type: "flowers", r: 0, solid: false, v: rng() });
    }
  }
  // Ruin pillars + broken arch
  for (const [x, y] of [[9, 45], [13, 45], [17, 45], [21, 45], [9, 55], [13, 55], [17, 55], [21, 55], [11, 50], [19, 50]])
    props.push({ x: px(x), y: px(y), type: "pillar", r: 12, solid: true, v: rng() });
  // Village lamps
  for (const [x, y] of [[70, 46], [82, 46], [70, 55], [82, 55], [76, 44], [76, 57]])
    props.push({ x: px(x), y: px(y), type: "lamp", r: 6, solid: true, v: 0 });

  const houses = [
    { x: px(69), y: px(45), w: 4 * TILE, h: 3 * TILE, roof: "#b5542d", label: "Mira's Cottage" },
    { x: px(80), y: px(45), w: 4 * TILE, h: 3 * TILE, roof: "#7a4a8c", label: "Bram's Forge" },
    { x: px(69), y: px(54), w: 4 * TILE, h: 3 * TILE, roof: "#2d7a6e", label: "Vale Inn" },
    { x: px(80), y: px(54), w: 4 * TILE, h: 3 * TILE, roof: "#c2922e", label: "Storehouse" },
    { x: px(75), y: px(42), w: 3 * TILE, h: 2.4 * TILE, roof: "#8c2d3f", label: "Ember Shrine" },
  ];

  const items = [
    // Ember shards (quest 1 needs 3; 5 exist)
    { kind: "shard", x: px(60), y: px(72) }, { kind: "shard", x: px(44), y: px(60) },
    { kind: "shard", x: px(30), y: px(40) }, { kind: "shard", x: px(24), y: px(50) },
    { kind: "shard", x: px(64), y: px(30) },
    // Moonherbs (quest 2 needs 4; 7 exist)
    { kind: "herb", x: px(45), y: px(63) }, { kind: "herb", x: px(40), y: px(60) },
    { kind: "herb", x: px(54), y: px(64) }, { kind: "herb", x: px(20), y: px(64) },
    { kind: "herb", x: px(36), y: px(38) }, { kind: "herb", x: px(58), y: px(78) },
    { kind: "herb", x: px(88), y: px(66) },
    // Potions hidden around the vale
    { kind: "potion", x: px(15), y: px(47) }, { kind: "potion", x: px(64), y: px(18) },
    { kind: "potion", x: px(96), y: px(70) },
  ].map((it, i) => ({ ...it, id: i, taken: false }));

  return {
    seed, tiles, props, houses, items,
    spawn: { x: px(76), y: px(52) },
    tileAt(x, y) {
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (!inB(tx, ty)) return T.MOUNTAIN;
      return tiles[idx(tx, ty)];
    },
  };
}

const SOLID_TILES = new Set([T.WATER, T.DEEP, T.MOUNTAIN]);

export function isSolid(world, x, y) {
  if (x < TILE || y < TILE || x > (W - 1) * TILE || y > (H - 1) * TILE) return true;
  if (SOLID_TILES.has(world.tileAt(x, y))) return true;
  for (const h of world.houses) {
    if (x > h.x - h.w / 2 && x < h.x + h.w / 2 && y > h.y - h.h / 2 && y < h.y + h.h / 2) return true;
  }
  for (const p of world.props) {
    if (!p.solid) continue;
    const dx = x - p.x, dy = y - p.y;
    if (dx * dx + dy * dy < p.r * p.r) return true;
  }
  return false;
}

// Move with axis-separated collision sliding. Mutates e.x/e.y, returns moved distance.
export function moveEntity(world, e, dx, dy) {
  const ox = e.x, oy = e.y, r = e.r || 11;
  if (!isSolid(world, e.x + dx + Math.sign(dx) * r * 0.7, e.y)) e.x += dx;
  if (!isSolid(world, e.x, e.y + dy + Math.sign(dy) * r * 0.7)) e.y += dy;
  return Math.hypot(e.x - ox, e.y - oy);
}
