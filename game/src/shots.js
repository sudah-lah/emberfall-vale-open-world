// Emberfall Vale — deterministic screenshot scenes (?shot=title|village|combat|night).
// Each scene stages the real game state so screenshots show genuine gameplay.
import { TILE } from "./world.js";

const px = (t) => t * TILE + TILE / 2;

export function applyShot(G, name) {
  G.shotMode = name;
  if (name === "title") {
    G.screen = "title";
    G.dayT = 0.34; // golden morning behind the title (noon = 0.5, midnight = 0)
    G.player.x = px(72); G.player.y = px(56);
    G.updateCamera(true);
    G.refreshMarker();
    return;
  }
  G.screen = "play";
  if (name === "village") {
    G.dayT = 0.4;
    G.player.x = px(76); G.player.y = px(52);
    G.player.dir = 1;
    G.quests.stage = 0; G.quests.started = true; G.quests.count = 1;
    G.inv.shards = 1; G.inv.coins = 12;
    G.dialog = { npc: "Mira · Shrine Keeper", text: "The shrine flame is dying, traveller. Bring me 3 ember shards — they glow in the meadow, by the lake and along the old road." };
    G.zoneName = "Emberfall Village"; G.zoneBannerT = 3;
  } else if (name === "combat") {
    G.dayT = 0.47;
    G.player.x = px(15); G.player.y = px(50);
    G.player.dir = 1; G.player.blade = 1; G.player.level = 3;
    G.player.hp = 78; G.player.maxHp = 110;
    G.quests.stage = 2; G.quests.started = true; G.quests.count = 1;
    G.inv.potions = 3; G.inv.coins = 34;
    G.player.swingT = 0.12; G.player.swingAngle = -0.3;
    // pull two skeletons into frame, one mid-hit
    const sk = G.enemies.filter((e) => e.kind === "skeleton");
    if (sk[0]) { sk[0].x = px(17.4); sk[0].y = px(49.2); sk[0].hp = 18; sk[0].hitFlash = 0.15; }
    if (sk[1]) { sk[1].x = px(13.2); sk[1].y = px(52.2); sk[1].hp = 46; }
    G.floaters.push({ x: px(17.4), y: px(48.2), text: "-16", color: "#ffe27a", life: 1, maxLife: 1 });
    G.zoneName = "Ruins of the Old Vale"; G.zoneBannerT = 3;
  } else if (name === "night") {
    G.dayT = 0.98; // deep night, lantern glow + stars
    G.player.x = px(64); G.player.y = px(17);
    G.player.dir = 1; G.player.blade = 2; G.player.level = 5;
    G.player.hp = 120; G.player.maxHp = 140;
    G.quests.stage = 3; G.quests.started = true; G.quests.count = 0;
    G.inv.potions = 4; G.inv.coins = 88;
    const brute = G.enemies.find((e) => e.kind === "brute");
    if (brute) { brute.x = px(64); brute.y = px(12.5); brute.hp = 196; }
    G.zoneName = "Frostpeak Pass"; G.zoneBannerT = 3;
  }
  G.updateCamera(true);
  G.refreshMarker();
}
