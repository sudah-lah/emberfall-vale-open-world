// Emberfall Vale — pure-logic tests. Run: node test/logic.test.mjs
import assert from "node:assert";
import { genWorld, isSolid, zoneAt, T, TILE } from "../game/src/world.js";
import { createQuestState, questEvent, currentQuest } from "../game/src/quests.js";
import { playerDamage, xpForLevel, makeEnemy, enemyStep } from "../game/src/entities.js";

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

ok("world gen is deterministic for a fixed seed", () => {
  const a = genWorld(20261224), b = genWorld(20261224);
  assert.deepEqual([...a.tiles], [...b.tiles]);
  assert.equal(a.props.length, b.props.length);
  assert.equal(a.items.length, 15);
});

ok("spawn, village and quest spots are walkable", () => {
  const w = genWorld();
  assert.equal(isSolid(w, w.spawn.x, w.spawn.y), false);
  for (const it of w.items) assert.equal(isSolid(w, it.x, it.y), false, `item ${it.id} blocked`);
  assert.equal(zoneAt(w.spawn.x, w.spawn.y), "Emberfall Village");
  assert.equal(zoneAt(64 * TILE, 10 * TILE), "Frostpeak Pass");
});

ok("water and mountains are solid, bridge is not", () => {
  const w = genWorld();
  assert.equal(isSolid(w, 34 * TILE, 70 * TILE), true); // middle of Lake Lumen
  let bridge = null;
  for (let i = 0; i < w.tiles.length; i++) if (w.tiles[i] === T.BRIDGE) { bridge = i; break; }
  assert.ok(bridge !== null, "expected at least one bridge tile");
  const bx = (bridge % 128) * TILE + 16, by = Math.floor(bridge / 128) * TILE + 16;
  assert.equal(isSolid(w, bx, by), false);
});

ok("quest chain: collect -> deliver -> next quest unlocks", () => {
  const s = createQuestState();
  assert.equal(currentQuest(s).id, "embers");
  assert.equal(questEvent(s, { type: "collect", kind: "shard" }).type, "none"); // not started
  assert.equal(questEvent(s, { type: "talk", npc: "Mira" }).questStarted, "Embers for Mira");
  questEvent(s, { type: "collect", kind: "shard" });
  questEvent(s, { type: "collect", kind: "shard" });
  const third = questEvent(s, { type: "collect", kind: "shard" });
  assert.equal(third.ready, true);
  const done = questEvent(s, { type: "talk", npc: "Mira" });
  assert.equal(done.questDone, "Embers for Mira");
  assert.equal(currentQuest(s).id, "herbs");
});

ok("full quest chain reaches finished (boss kill + report)", () => {
  const s = createQuestState();
  const run = (giver, kind, n) => {
    questEvent(s, { type: "talk", npc: giver });
    for (let i = 0; i < n; i++) questEvent(s, { type: kind === "shard" || kind === "herb" ? "collect" : "kill", kind });
    return questEvent(s, { type: "talk", npc: giver });
  };
  run("Mira", "shard", 3);
  run("Sana", "herb", 4);
  run("Bram", "skeleton", 3);
  const last = run("Mira", "brute", 1);
  assert.equal(last.allDone, true);
  assert.equal(s.finished, true);
  assert.equal(currentQuest(s), null);
});

ok("combat math: Ember Blade out-damages wooden sword, xp curve grows", () => {
  const fixed = () => 0.5;
  assert.ok(playerDamage(2, fixed) > playerDamage(1, fixed) * 1.8);
  assert.ok(xpForLevel(5) > xpForLevel(2) && xpForLevel(2) > xpForLevel(1));
});

ok("enemy AI chases a nearby player and lands hits in range", () => {
  const w = genWorld();
  const e = makeEnemy("slime", w.spawn.x + 200, w.spawn.y);
  e.homeX = e.x; e.homeY = e.y;
  const player = { x: w.spawn.x, y: w.spawn.y, r: 12, dead: false };
  // teleport into aggro range but out of reach: should close distance
  e.x = player.x + 120; e.homeX = e.x;
  const d0 = Math.hypot(e.x - player.x, e.y - player.y);
  for (let i = 0; i < 30; i++) enemyStep(w, e, player, 1 / 30);
  assert.ok(Math.hypot(e.x - player.x, e.y - player.y) < d0, "enemy should approach");
  // in range: should report a hit
  e.x = player.x + 24; e.y = player.y; e.atkCd = 0;
  assert.equal(enemyStep(w, e, player, 1 / 30), "hitPlayer");
});

console.log(`\n${passed} tests passed`);
