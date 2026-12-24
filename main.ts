// Emberfall Vale — entry packager.
// Copies game/ and screenshots/ into the output directory and writes dossier.json.
// Run: node main.ts   (output: $MAKEFUN_OUTPUT_DIR or /output)
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

const screenshots = existsSync(join(here, "screenshots"))
  ? readdirSync(join(here, "screenshots")).filter((f) => f.endsWith(".jpg")).sort()
  : [];

const dossier = {
  title: "Emberfall Vale",
  tagline: "An open-world adventure in one living valley",
  description:
    "Explore a hand-crafted open world — Emberfall Village, Whisperwood Forest, Lake Lumen, " +
    "Sunmeadow, the Ruins of the Old Vale and Frostpeak Pass. Four chained quests (collect, " +
    "deliver, defeat, boss), NPC dialog, melee combat with wolves, slimes, skeletons and the " +
    "Frost Brute, inventory and potions, XP and levels, a day-night cycle with rain and " +
    "fireflies, minimap and compass, synthesized sound and music, touch controls, and " +
    "localStorage save. Static site, no external assets or network calls.",
  entry: "game/index.html",
  screenshots: screenshots.map((f) => `screenshots/${f}`),
  controls: "WASD/arrows/click/touch joystick to move, Space attack, E talk, Q potion, M mute",
  tech: "Vanilla JS ES modules + Canvas 2D + WebAudio, zero dependencies",
};

writeFileSync(join(out, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");
console.log(`Emberfall Vale packaged to ${out} (${screenshots.length} screenshots)`);
