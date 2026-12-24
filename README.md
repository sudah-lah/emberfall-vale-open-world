# Emberfall Vale

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/sudah-lah/emberfall-vale-open-world/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/sudah-lah/emberfall-vale-open-world/reward.svg)

**An open-world adventure in one living valley** — built for the
[make.fun "best open world game" bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).
Static site, zero dependencies, no external assets or network calls: vanilla JS
ES modules + Canvas 2D + WebAudio synth.

![Emberfall Village](screenshots/02-village-quest.jpg)

## The world

One hand-tuned, seed-generated valley (128×96 tiles) you can roam freely with a
scrolling camera:

- **Emberfall Village** — shrine, forge, inn, storehouse, lamps that glow at night
- **Whisperwood Forest** — wolves under the pines
- **Lake Lumen & the river** — sandy shores, a bridge on the old road
- **Sunmeadow** — bouncing slimes and ember shards
- **Ruins of the Old Vale** — broken pillars, skeletons, hidden potions
- **Frostpeak Pass** — snowfield, ice peaks and the Frost Brute boss

## Quests (a full story chain)

1. **Embers for Mira** — collect 3 ember shards, relight the shrine
2. **Moonherbs for Sana** — gather 4 moonherbs by the lake and forest
3. **Bones of the Old Vale** — shatter 3 skeletons, earn the **Ember Blade**
4. **The Frost Brute** — defeat the boss at Frostpeak, return a hero

Plus: NPC dialog, melee combat with knockback and hit-flash, enemy AI
(wander/chase/leash/respawn), XP & levels, coins, potions, inventory,
quest tracker with distance marker, minimap, compass, day–night cycle with
stars/fireflies/lantern glow, rain spells, synthesized SFX + ambient music
with mute, death & respawn at the shrine, victory screen, and auto-save to
localStorage (Continue / New Game on the title screen).

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Mouse click | Walk to point |
| Touch drag (left side) | Virtual joystick |
| Space / J / ⚔ button | Attack (auto-aims nearest foe) |
| E / Enter / 💬 button | Talk / advance dialog |
| Q / H / 🧪 button | Drink potion |
| M / 🔊 button | Mute |

## Run locally

```sh
node serve.ts          # http://localhost:8080/
# or open game/index.html through any static server
```

Package the entry (copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR`
or `/output`, writes `dossier.json`):

```sh
node main.ts
```

Run the pure-logic tests (world gen determinism, quest chain, combat math, AI):

```sh
node test/logic.test.mjs
```

Screenshot scenes are staged deterministically via `?shot=title|village|combat|night`
(see `shots.json`).

## Layout

```
game/index.html      page shell + title screen
game/style.css       layout, title card, touch buttons
game/src/main.js     game loop, combat, dialog, save/load
game/src/world.js    seeded world generation, collision
game/src/entities.js NPCs, enemy AI, combat math
game/src/quests.js   quest chain state machine
game/src/render.js   canvas renderer, HUD, minimap
game/src/input.js    keyboard / click-to-move / touch joystick
game/src/audio.js    WebAudio synth SFX + ambient music
game/src/shots.js    deterministic screenshot scenes
main.ts              entry packager (dossier.json)
serve.ts             tiny static server
shots.json           screenshot manifest
screenshots/         1280×720 gameplay stills
test/logic.test.mjs  node tests for pure logic
```

MIT © 2026 Sudah Lah
