// Emberfall Vale — NPC / enemy definitions, AI and combat math (pure-ish).
import { moveEntity, TILE } from "./world.js";

export const ENEMY_TYPES = {
  slime:    { name: "Meadow Slime", hp: 22, speed: 42, dmg: 6,  xp: 8,  coins: [1, 4],  aggro: 150, color: "#57c96b", r: 13 },
  wolf:     { name: "Whisperwolf",  hp: 34, speed: 88, dmg: 10, xp: 16, coins: [2, 6],  aggro: 210, color: "#7d8aa0", r: 13 },
  skeleton: { name: "Vale Skeleton", hp: 46, speed: 58, dmg: 13, xp: 26, coins: [4, 10], aggro: 230, color: "#e8e2d0", r: 13 },
  brute:    { name: "FROST BRUTE",  hp: 260, speed: 52, dmg: 22, xp: 150, coins: [60, 90], aggro: 300, color: "#bfe3f2", r: 30 },
};

const px = (t) => t * TILE + TILE / 2;

export function spawnEnemies() {
  const list = [];
  const add = (kind, tx, ty) => list.push(makeEnemy(kind, px(tx), px(ty)));
  // Sunmeadow + lakeshore slimes
  add("slime", 58, 70); add("slime", 64, 76); add("slime", 54, 78);
  add("slime", 88, 64); add("slime", 94, 74); add("slime", 44, 58);
  // Forest wolves
  add("wolf", 30, 34); add("wolf", 24, 24); add("wolf", 38, 26);
  add("wolf", 100, 34); add("wolf", 34, 44);
  // Ruin skeletons (quest 3)
  add("skeleton", 12, 47); add("skeleton", 18, 53); add("skeleton", 15, 50);
  add("skeleton", 10, 53); add("skeleton", 20, 46);
  // Snowfield guards + boss
  add("wolf", 60, 20); add("skeleton", 68, 16);
  add("brute", 64, 10);
  return list;
}

export function makeEnemy(kind, x, y) {
  const t = ENEMY_TYPES[kind];
  return {
    kind, name: t.name, x, y, homeX: x, homeY: y, r: t.r,
    hp: t.hp, maxHp: t.hp, speed: t.speed, dmg: t.dmg, xp: t.xp,
    aggro: t.aggro, color: t.color, coins: t.coins,
    state: "idle", wanderT: Math.random() * 3, tx: x, ty: y,
    atkCd: 0, hitFlash: 0, kbx: 0, kby: 0, dead: false, respawnT: 0, phase: Math.random() * 6.28,
  };
}

export const NPCS = [
  { name: "Mira", role: "Shrine Keeper", x: px(74), y: px(49), color: "#e07840", homeX: px(74), homeY: px(49),
    lines: ["The shrine flame remembers every kindness.", "Frostpeak glitters even at noon. Beautiful, and deadly."] },
  { name: "Bram", role: "Blacksmith", x: px(79), y: px(49), color: "#8c5a2d", homeX: px(79), homeY: px(49),
    lines: ["Mind the forge sparks, eh?", "A blade is only as brave as its bearer."] },
  { name: "Sana", role: "Herbalist", x: px(46), y: px(65), color: "#2d9e8c", homeX: px(46), homeY: px(65),
    lines: ["Lake Lumen is calmest at dawn.", "Moonherbs glow faintly after rain."] },
  { name: "Pip", role: "Village Kid", x: px(76), y: px(55), color: "#e0c040", homeX: px(76), homeY: px(55),
    lines: ["I saw a slime bounce THIS high!", "When I grow up I'll cross Frostpeak Pass!"] },
];

// Player sword damage by blade level (1 = wooden, 2 = Ember Blade).
export function playerDamage(blade, rng = Math.random) {
  const base = blade >= 2 ? 26 : 13;
  return Math.round(base * (0.85 + rng() * 0.4));
}

export function xpForLevel(level) { return 40 + (level - 1) * 35; }

// One AI tick. Returns "hitPlayer" when the enemy lands a blow this tick.
export function enemyStep(world, e, player, dt) {
  if (e.dead) return null;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.atkCd = Math.max(0, e.atkCd - dt);
  // knockback decay
  if (e.kbx || e.kby) {
    moveEntity(world, e, e.kbx * dt, e.kby * dt);
    e.kbx *= Math.pow(0.001, dt); e.kby *= Math.pow(0.001, dt);
    if (Math.abs(e.kbx) < 4) e.kbx = 0;
    if (Math.abs(e.kby) < 4) e.kby = 0;
  }
  const dx = player.x - e.x, dy = player.y - e.y;
  const dist = Math.hypot(dx, dy);
  const leash = e.kind === "brute" ? 14 * TILE : 11 * TILE;
  const homeDist = Math.hypot(e.homeX - e.x, e.homeY - e.y);

  if (dist < e.aggro && homeDist < leash && !player.dead) e.state = "chase";
  else if (e.state === "chase" && (dist > e.aggro * 1.6 || homeDist >= leash)) e.state = "return";

  let mx = 0, my = 0;
  if (e.state === "chase") {
    if (dist > e.r + player.r + 4) { mx = (dx / dist) * e.speed; my = (dy / dist) * e.speed; }
    else if (e.atkCd <= 0) { e.atkCd = e.kind === "brute" ? 1.3 : 0.95; return "hitPlayer"; }
  } else if (e.state === "return") {
    const hx = e.homeX - e.x, hy = e.homeY - e.y, hd = Math.hypot(hx, hy);
    if (hd < 8) { e.state = "idle"; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5); }
    else { mx = (hx / hd) * e.speed * 0.8; my = (hy / hd) * e.speed * 0.8; }
  } else {
    e.wanderT -= dt;
    if (e.wanderT <= 0) {
      e.wanderT = 2 + Math.random() * 3;
      const a = Math.random() * Math.PI * 2, d = Math.random() * 2.4 * TILE;
      e.tx = e.homeX + Math.cos(a) * d; e.ty = e.homeY + Math.sin(a) * d;
    }
    const wx = e.tx - e.x, wy = e.ty - e.y, wd = Math.hypot(wx, wy);
    if (wd > 6) { mx = (wx / wd) * e.speed * 0.32; my = (wy / wd) * e.speed * 0.32; }
  }
  if (mx || my) moveEntity(world, e, mx * dt, my * dt);
  e.phase += dt * (e.state === "chase" ? 9 : 4);
  return null;
}

export function npcStep(world, n, dt, t) {
  // Gentle idle stroll around home.
  const tx = n.homeX + Math.sin(t * 0.21 + n.x) * 46;
  const ty = n.homeY + Math.cos(t * 0.17 + n.y) * 30;
  const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
  if (d > 4) moveEntity(world, { ...n, r: 11, get x() { return n.x; }, set x(v) { n.x = v; }, get y() { return n.y; }, set y(v) { n.y = v; } }, (dx / d) * 26 * dt, (dy / d) * 26 * dt);
}
