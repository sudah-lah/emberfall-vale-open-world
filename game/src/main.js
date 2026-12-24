// Emberfall Vale — game loop, combat, dialog, save/load.
import { genWorld, moveEntity, zoneAt, TILE, W, H } from "./world.js";
import { spawnEnemies, NPCS, enemyStep, npcStep, playerDamage, xpForLevel } from "./entities.js";
import { createQuestState, currentQuest, questEvent } from "./quests.js";
import { render, buildMinimap, VW, VH, nightAmount } from "./render.js";
import { createInput } from "./input.js";
import { Sfx } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const sfx = new Sfx();
const SAVE_KEY = "emberfall-vale-save-v1";

const world = genWorld();
buildMinimap(world);

const G = {
  world,
  playerName: "Wren",
  player: {
    x: world.spawn.x, y: world.spawn.y, r: 12, dir: 1, heading: Math.PI / 2,
    hp: 100, maxHp: 100, level: 1, xp: 0, blade: 1,
    speed: 196, walkPhase: 0, swingT: 0, swingAngle: 0, atkCd: 0, hurtCd: 0, dead: false, stepT: 0,
  },
  npcs: NPCS.map((n) => ({ ...n })),
  enemies: spawnEnemies(),
  quests: createQuestState(),
  inv: { shards: 0, herbs: 0, potions: 2, coins: 0 },
  cam: { x: 0, y: 0 },
  t: 0, dayT: 0.32, playTime: 0, // morning; noon = 0.5, midnight = 0
  screen: "title", // title | play | dead | victory
  dialog: null,
  toasts: [], particles: [], floaters: [],
  zoneName: "Emberfall Village", zoneBannerT: 0,
  questMarker: null, markerDist: 0, heading: Math.PI / 2,
  raining: false, rainT: 40,
  stats: { kills: 0 },
  clickTarget: null, joy: null,
  shotMode: null,
  get xpNeed() { return xpForLevel(this.player.level); },
  updateCamera(snap = false) {
    const tx = clamp(this.player.x - VW / 2, 0, W * TILE - VW);
    const ty = clamp(this.player.y - VH / 2, 0, H * TILE - VH);
    if (snap) { this.cam.x = tx; this.cam.y = ty; }
    else {
      this.cam.x += (tx - this.cam.x) * 0.12;
      this.cam.y += (ty - this.cam.y) * 0.12;
    }
  },
  refreshMarker() { refreshMarker(); },
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function toast(text) {
  G.toasts.push({ text, life: 4.2 });
  if (G.toasts.length > 4) G.toasts.shift();
}
function burst(x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.9);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      r: 2 + Math.random() * 3.4, color, life: 0.55 + Math.random() * 0.4, maxLife: 0.9,
    });
  }
}
function floater(x, y, text, color = "#ffe27a") {
  G.floaters.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
}

function npcByName(name) { return G.npcs.find((n) => n.name === name); }

function refreshMarker() {
  const q = currentQuest(G.quests);
  if (!q) { G.questMarker = null; G.markerDist = 0; return; }
  let target = null;
  if (!G.quests.started || G.quests.count >= q.need) {
    const n = npcByName(q.giver);
    if (n) target = { x: n.x, y: n.y };
  } else if (q.kind === "shard" || q.kind === "herb") {
    let best = 1e12;
    for (const it of world.items) {
      if (it.taken || it.kind !== q.kind) continue;
      const d = Math.hypot(it.x - G.player.x, it.y - G.player.y);
      if (d < best) { best = d; target = { x: it.x, y: it.y }; }
    }
  } else if (q.kind === "skeleton" || q.kind === "brute") {
    let best = 1e12;
    for (const e of G.enemies) {
      if (e.dead || e.kind !== q.kind) continue;
      const d = Math.hypot(e.x - G.player.x, e.y - G.player.y);
      if (d < best) { best = d; target = { x: e.x, y: e.y }; }
    }
  }
  G.questMarker = target;
  G.markerDist = target ? Math.round(Math.hypot(target.x - G.player.x, target.y - G.player.y) / TILE) : 0;
}

// ---------- save / load ----------
function save() {
  if (G.shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: { x: G.player.x, y: G.player.y, hp: G.player.hp, maxHp: G.player.maxHp, level: G.player.level, xp: G.player.xp, blade: G.player.blade },
      quests: G.quests, inv: G.inv, stats: G.stats, playTime: G.playTime, dayT: G.dayT,
      takenItems: world.items.filter((i) => i.taken).map((i) => i.id),
      deadEnemies: G.enemies.map((e, i) => (e.dead && e.kind === "brute" ? i : -1)).filter((i) => i >= 0),
    }));
  } catch { /* storage unavailable */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    Object.assign(G.player, s.player);
    G.quests = s.quests; G.inv = s.inv; G.stats = s.stats || { kills: 0 };
    G.playTime = s.playTime || 0; G.dayT = s.dayT ?? 0.18;
    for (const id of s.takenItems || []) if (world.items[id]) world.items[id].taken = true;
    for (const i of s.deadEnemies || []) if (G.enemies[i]) { G.enemies[i].dead = true; G.enemies[i].hp = 0; }
    return true;
  } catch { return false; }
}
const hasSave = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } })();

// ---------- input ----------
const input = createInput(canvas, {
  onMute: toggleMute,
  onAnyInput: () => sfx.ensure(),
  screenToWorld: (sx, sy) => ({ x: sx + G.cam.x, y: sy + G.cam.y }),
});
function toggleMute() {
  sfx.ensure();
  sfx.muted = !sfx.muted;
  document.getElementById("btn-mute").textContent = sfx.muted ? "🔇" : "🔊";
  toast(sfx.muted ? "🔇 Sound off" : "🔊 Sound on");
}
document.getElementById("btn-mute").addEventListener("click", toggleMute);
document.getElementById("btn-atk").addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.ensure(); input.attackQueued = true; });
document.getElementById("btn-talk").addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.ensure(); input.talkQueued = true; });
document.getElementById("btn-potion").addEventListener("pointerdown", (e) => { e.preventDefault(); sfx.ensure(); input.potionQueued = true; });

function startGame(useSave) {
  sfx.ensure();
  if (useSave) load();
  document.getElementById("title").classList.add("hidden");
  document.getElementById("touch-ui").style.display = "flex";
  G.screen = "play";
  G.updateCamera(true);
  refreshMarker();
  const q = currentQuest(G.quests);
  toast(q && !G.quests.started ? `⚔ New quest: talk to ${q.giver} (!)` : "⚔ Welcome to Emberfall Vale");
  sfx.quest();
}
document.getElementById("btn-start").addEventListener("click", () => startGame(hasSave));
if (hasSave) {
  const c = document.getElementById("btn-continue");
  const n = document.getElementById("btn-new");
  c.classList.remove("hidden"); n.classList.remove("hidden");
  document.getElementById("btn-start").textContent = "▶ Continue adventure";
  c.addEventListener("click", () => startGame(true));
  n.addEventListener("click", () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* noop */ }
    location.reload();
  });
}

// ---------- gameplay actions ----------
function nearestNpc(maxDist = 74) {
  let best = null, bd = maxDist;
  for (const n of G.npcs) {
    const d = Math.hypot(n.x - G.player.x, n.y - G.player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function talk() {
  if (G.screen === "victory") { G.screen = "play"; return; }
  if (G.dialog) { G.dialog = null; return; }
  const n = nearestNpc();
  if (!n) { toast("No one nearby to talk to"); return; }
  sfx.talk();
  const res = questEvent(G.quests, { type: "talk", npc: n.name });
  if (res.type === "dialog") {
    G.dialog = { npc: `${n.name} · ${n.role}`, text: res.text };
    if (res.questStarted) { toast(`⚔ Quest started: ${res.questStarted}`); sfx.quest(); }
    if (res.questDone) {
      toast(`🏆 Quest complete: ${res.questDone}`);
      sfx.quest();
      grantQuestReward(res.questDone);
      burst(G.player.x, G.player.y - 20, "#ffd23c", 26, 170);
      if (res.allDone) { G.screen = "victory"; }
    }
  } else {
    const line = n.lines[Math.floor(Math.random() * n.lines.length)];
    G.dialog = { npc: `${n.name} · ${n.role}`, text: line };
  }
  refreshMarker();
  save();
}

function grantQuestReward(title) {
  if (title === "Embers for Mira") { G.inv.coins += 25; G.inv.shards = Math.max(0, G.inv.shards - 3); toast("🪙 +25 coins"); }
  if (title === "Moonherbs for Sana") { G.inv.potions += 2; G.inv.herbs = Math.max(0, G.inv.herbs - 4); toast("🧪 +2 potions"); }
  if (title === "Bones of the Old Vale") { G.player.blade = 2; toast("🗡 You received the EMBER BLADE!"); }
  if (title === "The Frost Brute") { G.inv.coins += 150; toast("🪙 +150 coins — hero's reward!"); }
}

function attack() {
  const p = G.player;
  if (p.atkCd > 0 || p.dead) return;
  p.atkCd = 0.34;
  p.swingT = 0.22;
  // aim at nearest enemy in range, else facing
  let target = null, bd = 120;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bd) { bd = d; target = e; }
  }
  p.swingAngle = target ? Math.atan2(target.y - p.y, target.x - p.x) : (p.dir > 0 ? 0 : Math.PI);
  if (target) p.dir = target.x >= p.x ? 1 : -1;
  sfx.swing();
  let hitAny = false;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > 74 + e.r) continue;
    const ang = Math.atan2(e.y - p.y, e.x - p.x);
    let diff = Math.abs(((ang - p.swingAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (diff > 1.25 && d > 40) continue;
    hitAny = true;
    const dmg = playerDamage(p.blade) + (p.level - 1) * 2;
    e.hp -= dmg;
    e.hitFlash = 0.16;
    e.state = "chase";
    const kb = e.kind === "brute" ? 60 : 300;
    e.kbx = Math.cos(ang) * kb; e.kby = Math.sin(ang) * kb;
    floater(e.x, e.y - e.r - 16, `-${dmg}`, p.blade >= 2 ? "#ffb060" : "#ffe27a");
    burst(e.x, e.y - 8, p.blade >= 2 ? "#ff9c4a" : "#e8f2ff", 8, 120);
    if (e.hp <= 0) killEnemy(e);
  }
  if (hitAny) sfx.hit();
}

function killEnemy(e) {
  e.dead = true;
  e.respawnT = e.kind === "brute" ? Infinity : 45;
  G.stats.kills += 1;
  const coins = e.coins[0] + Math.floor(Math.random() * (e.coins[1] - e.coins[0] + 1));
  G.inv.coins += coins;
  floater(e.x, e.y - 34, `+${e.xp} XP · +${coins}🪙`, "#aee8ff");
  burst(e.x, e.y - 10, e.color, e.kind === "brute" ? 60 : 22, 190);
  sfx.die();
  gainXp(e.xp);
  const res = questEvent(G.quests, { type: "kill", kind: e.kind });
  if (res.type === "progress") {
    toast(res.ready ? "⚔ Objective complete — return to the quest giver!" : `⚔ Progress ${res.count}/${res.need}`);
    if (res.ready) sfx.quest();
  }
  if (e.kind === "brute") toast("❄ The Frost Brute has fallen! Return to Mira.");
  refreshMarker();
  save();
}

function gainXp(amount) {
  const p = G.player;
  p.xp += amount;
  while (p.xp >= xpForLevel(p.level)) {
    p.xp -= xpForLevel(p.level);
    p.level += 1;
    p.maxHp += 12;
    p.hp = Math.min(p.maxHp, p.hp + 40);
    toast(`⭐ Level up! You are now level ${p.level} (max HP ${p.maxHp})`);
    burst(p.x, p.y - 16, "#ffd23c", 30, 180);
    sfx.levelup();
  }
}

function hurtPlayer(dmg, fromX, fromY) {
  const p = G.player;
  if (p.hurtCd > 0 || p.dead) return;
  p.hurtCd = 0.65;
  p.hp -= dmg;
  floater(p.x, p.y - 44, `-${dmg}`, "#ff8a7a");
  burst(p.x, p.y - 12, "#e0503c", 10, 130);
  sfx.hurt();
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  moveEntity(world, p, Math.cos(a) * 26, Math.sin(a) * 26);
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true;
    G.screen = "dead";
    sfx.die();
    setTimeout(() => {
      p.x = world.spawn.x; p.y = world.spawn.y;
      p.hp = Math.round(p.maxHp * 0.6);
      p.dead = false;
      G.inv.coins = Math.max(0, G.inv.coins - 10);
      G.screen = "play";
      G.updateCamera(true);
      toast("🔥 You wake by the shrine (-10 coins)");
      save();
    }, 2400);
  }
}

function usePotion() {
  const p = G.player;
  if (G.inv.potions <= 0) { toast("🧪 No potions left — find more in the vale"); return; }
  if (p.hp >= p.maxHp) { toast("HP already full"); return; }
  G.inv.potions -= 1;
  const healed = Math.min(p.maxHp - p.hp, 55);
  p.hp += healed;
  floater(p.x, p.y - 44, `+${Math.round(healed)} HP`, "#8cffb0");
  burst(p.x, p.y - 14, "#8cffb0", 18, 110);
  sfx.pickup();
}

// ---------- per-frame update ----------
let saveT = 0;
function update(dt) {
  G.t += dt;
  const p = G.player;
  G.clickTarget = input.clickTarget;
  G.joy = input.joy;

  if (G.screen === "title") {
    // slow scenic pan behind the title card
    G.cam.x = clamp(world.spawn.x - VW / 2 + Math.sin(G.t * 0.07) * 260, 0, W * TILE - VW);
    G.cam.y = clamp(world.spawn.y - VH / 2 + Math.cos(G.t * 0.05) * 130, 0, H * TILE - VH);
    for (const n of G.npcs) npcStep(world, n, dt, G.t);
    updateFx(dt);
    return;
  }
  if (G.screen !== "play" && G.screen !== "victory") { updateFx(dt); return; }

  G.playTime += dt;
  G.dayT = (G.dayT + dt / 300) % 1; // full day = 5 minutes
  // weather: rain spells
  G.rainT -= dt;
  if (G.rainT <= 0) {
    G.raining = !G.raining && Math.random() < 0.55;
    G.rainT = G.raining ? 26 + Math.random() * 20 : 55 + Math.random() * 60;
    if (G.raining) toast("🌧 Rain sweeps over the vale");
  }
  sfx.music(dt, nightAmount(G.dayT) > 0.3);

  if (input.talkQueued) { input.talkQueued = false; talk(); }
  if (G.dialog) { updateFx(dt); G.updateCamera(); return; }
  if (input.attackQueued) { input.attackQueued = false; attack(); }
  if (input.potionQueued) { input.potionQueued = false; usePotion(); }

  // movement: keys/joystick first, else click-to-move steering
  const v = input.vector();
  let mx = v.x, my = v.y;
  if (!mx && !my && input.clickTarget) {
    const dx = input.clickTarget.x - p.x, dy = input.clickTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) input.clickTarget = null;
    else { mx = dx / d; my = dy / d; }
  }
  if (mx || my) {
    const moved = moveEntity(world, p, mx * p.speed * dt, my * p.speed * dt);
    if (moved > 0.4) {
      p.walkPhase += dt * 11;
      p.stepT -= dt;
      if (p.stepT <= 0) { p.stepT = 0.3; sfx.step(); }
    } else if (input.clickTarget) {
      input.clickTarget = null; // blocked: stop instead of grinding
    }
    if (Math.abs(mx) > 0.15) p.dir = mx > 0 ? 1 : -1;
    G.heading = Math.atan2(my, mx) + Math.PI / 2;
  }
  p.atkCd = Math.max(0, p.atkCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  // slow regen in the village (safe haven)
  if (zoneAt(p.x, p.y) === "Emberfall Village" && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + dt * 2.2);

  // zone banner
  const zone = zoneAt(p.x, p.y);
  if (zone !== G.zoneName) { G.zoneName = zone; G.zoneBannerT = 3.2; }
  G.zoneBannerT = Math.max(0, G.zoneBannerT - dt);

  // NPCs + enemies
  for (const n of G.npcs) npcStep(world, n, dt, G.t);
  for (const e of G.enemies) {
    if (e.dead) {
      if (e.respawnT !== Infinity) {
        e.respawnT -= dt;
        if (e.respawnT <= 0 && Math.hypot(e.homeX - p.x, e.homeY - p.y) > 520) {
          e.dead = false; e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; e.state = "idle";
        } else if (e.respawnT <= 0) e.respawnT = 5;
      }
      continue;
    }
    if (Math.hypot(e.x - p.x, e.y - p.y) > 1100) continue; // far away: sleep
    const ev = enemyStep(world, e, p, dt);
    if (ev === "hitPlayer") hurtPlayer(e.dmg, e.x, e.y);
  }

  // pickups
  for (const it of world.items) {
    if (it.taken) continue;
    if (Math.hypot(it.x - p.x, it.y - p.y) < 34) {
      it.taken = true;
      sfx.pickup();
      burst(it.x, it.y, it.kind === "shard" ? "#ff9c4a" : it.kind === "herb" ? "#8cffb0" : "#ff8ca8", 16, 130);
      if (it.kind === "shard") { G.inv.shards += 1; floater(it.x, it.y - 26, "◆ Ember shard", "#ffb060"); }
      if (it.kind === "herb") { G.inv.herbs += 1; floater(it.x, it.y - 26, "🌿 Moonherb", "#a8ffc8"); }
      if (it.kind === "potion") { G.inv.potions += 1; floater(it.x, it.y - 26, "🧪 Potion", "#ffa8c0"); }
      const res = questEvent(G.quests, { type: "collect", kind: it.kind });
      if (res.type === "progress") {
        toast(res.ready ? "⚔ Objective complete — return to the quest giver!" : `⚔ Progress ${res.count}/${res.need}`);
        if (res.ready) sfx.quest();
      }
      refreshMarker();
      save();
    }
  }

  // ambient particles: fireflies at night, drifting leaves by day
  if (Math.random() < dt * 7) {
    const night = nightAmount(G.dayT) > 0.25;
    G.particles.push({
      x: p.x + (Math.random() - 0.5) * 900, y: p.y + (Math.random() - 0.5) * 560,
      vx: (Math.random() - 0.5) * 26, vy: -8 - Math.random() * 18,
      r: night ? 2.2 : 2.8, color: night ? "#ffe98a" : "#b8e08a",
      life: 2.4, maxLife: 2.4,
    });
  }

  refreshMarkerThrottled(dt);
  updateFx(dt);
  G.updateCamera();
  saveT += dt;
  if (saveT > 6) { saveT = 0; save(); }
}

let markerT = 0;
function refreshMarkerThrottled(dt) {
  markerT -= dt;
  if (markerT <= 0) { markerT = 0.4; refreshMarker(); }
}

function updateFx(dt) {
  for (const t of G.toasts) t.life -= dt;
  G.toasts = G.toasts.filter((t) => t.life > 0);
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt * (p.maxLife < 1.2 ? 1 : -0.12);
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= 42 * dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
}

// ---------- boot / loop ----------
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  document.getElementById("title").classList.toggle("hidden", shot !== "title");
  if (shot !== "title") document.getElementById("touch-ui").style.display = "none";
  applyShot(G, shot);
  // settle a few frames so particles/animation look alive in the still
  for (let i = 0; i < 24; i++) { G.t += 1 / 30; updateFx(1 / 30); }
  G.zoneBannerT = 3;
  refreshMarker();
} else {
  G.updateCamera(true);
  refreshMarker();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.shotMode) update(dt);
  else G.t += dt; // keep water/particles animating in shot scenes without moving actors
  render(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// exposed for automated playtests
window.__emberfall = { G, attack, talk, usePotion, startGame };
