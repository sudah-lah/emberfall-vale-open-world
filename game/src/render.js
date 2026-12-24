// Emberfall Vale — canvas renderer: world, entities, HUD, minimap.
import { TILE, W, H, T, hash2, zoneAt } from "./world.js";
import { currentQuest } from "./quests.js";

export const VW = 1280, VH = 720;

const TILE_COLORS = {
  [T.GRASS]: ["#6fae4e", "#67a649", "#77b657"],
  [T.FOREST]: ["#4e7d3a", "#477335", "#558843"],
  [T.SAND]: ["#e3cf9a", "#dcc48d", "#e9d8a8"],
  [T.WATER]: ["#3d7fc4", "#3574b8", "#4789cc"],
  [T.DEEP]: ["#2b5f9e", "#26578f", "#3168ab"],
  [T.SNOW]: ["#eef4f8", "#e4edf4", "#f6fafc"],
  [T.MOUNTAIN]: ["#8a8d94", "#7d8089", "#979aa2"],
  [T.PATH]: ["#c2a06b", "#b8955e", "#cbaa77"],
  [T.VILLAGE]: ["#a8b06a", "#a0a862", "#b0b874"],
  [T.RUIN]: ["#9a958a", "#8f8a7f", "#a5a096"],
  [T.BRIDGE]: ["#9a6b40", "#8f6238", "#a5764a"],
  [T.FLOWERS]: ["#74b354", "#6ca94e", "#7dbc5c"],
};

let minimapCanvas = null;
export function buildMinimap(world) {
  minimapCanvas = document.createElement("canvas");
  minimapCanvas.width = W; minimapCanvas.height = H;
  const c = minimapCanvas.getContext("2d");
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    c.fillStyle = TILE_COLORS[world.tiles[y * W + x]][0];
    c.fillRect(x, y, 1, 1);
  }
  c.fillStyle = "#b5542d";
  for (const h of world.houses) c.fillRect(h.x / TILE - 2, h.y / TILE - 1, 4, 3);
  return minimapCanvas;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTiles(ctx, G) {
  const { world, cam, t } = G;
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(W - 1, Math.ceil((cam.x + VW) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(H - 1, Math.ceil((cam.y + VH) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = world.tiles[y * W + x];
      const cols = TILE_COLORS[tile];
      ctx.fillStyle = cols[Math.floor(hash2(x, y, 777) * 3)];
      const sx = x * TILE - cam.x, sy = y * TILE - cam.y;
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      if ((tile === T.WATER || tile === T.DEEP) && hash2(x, y, 55) > 0.55) {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        const off = Math.sin(t * 1.6 + x * 1.3 + y) * 4;
        ctx.beginPath();
        ctx.moveTo(sx + 6 + off, sy + 16);
        ctx.quadraticCurveTo(sx + 16 + off, sy + 11, sx + 26 + off, sy + 16);
        ctx.stroke();
      }
      if (tile === T.BRIDGE) {
        ctx.strokeStyle = "rgba(70,45,20,0.55)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx + TILE, sy + 6);
        ctx.moveTo(sx, sy + TILE - 6); ctx.lineTo(sx + TILE, sy + TILE - 6); ctx.stroke();
      }
      if (tile === T.MOUNTAIN) {
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 3); ctx.lineTo(sx + 27, sy + 24); ctx.lineTo(sx + 5, sy + 24);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 3); ctx.lineTo(sx + 27, sy + 24); ctx.lineTo(sx + 16, sy + 24);
        ctx.closePath(); ctx.fill();
      }
      if (tile === T.RUIN && hash2(x, y, 91) > 0.6) {
        ctx.strokeStyle = "rgba(60,55,45,0.35)"; ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
      }
    }
  }
}

function drawProp(ctx, p, cam, t, night) {
  const x = p.x - cam.x, y = p.y - cam.y;
  if (x < -70 || y < -90 || x > VW + 70 || y > VH + 70) return;
  if (p.type === "tree" || p.type === "pine") {
    const sway = Math.sin(t * 1.1 + p.x * 0.02) * 2;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath(); ctx.ellipse(x + 6, y + 14, 20, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#6b4a2a"; ctx.fillRect(x - 3, y + 2, 6, 14);
    if (p.type === "pine") {
      ctx.fillStyle = "#2e5d46";
      for (let i = 0; i < 3; i++) {
        const w = 30 - i * 7, yy = y - 6 - i * 15;
        ctx.beginPath(); ctx.moveTo(x + sway, yy - 22); ctx.lineTo(x + w / 2, yy); ctx.lineTo(x - w / 2, yy); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath(); ctx.moveTo(x + sway, y - 58); ctx.lineTo(x + 7, y - 44); ctx.lineTo(x - 7, y - 44); ctx.closePath(); ctx.fill();
    } else {
      const greens = ["#3f7d33", "#4c8c3c", "#5a9c46"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[i];
        ctx.beginPath();
        ctx.arc(x + sway + (i - 1) * 11, y - 14 - (i === 1 ? 10 : 0), 17 - Math.abs(i - 1) * 3, 0, 7);
        ctx.fill();
      }
      if (p.v > 0.8) { ctx.fillStyle = "#e07840"; ctx.beginPath(); ctx.arc(x + 8, y - 18, 3, 0, 7); ctx.arc(x - 10, y - 10, 3, 0, 7); ctx.fill(); }
    }
  } else if (p.type === "rock") {
    ctx.fillStyle = "#8d9099";
    ctx.beginPath(); ctx.ellipse(x, y, 15, 11, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#a6aab3";
    ctx.beginPath(); ctx.ellipse(x - 4, y - 4, 9, 6, -0.4, 0, 7); ctx.fill();
  } else if (p.type === "pillar") {
    ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(x - 10, y + 12, 24, 6);
    ctx.fillStyle = "#b8b2a4"; ctx.fillRect(x - 8, y - 34, 16, 48);
    ctx.fillStyle = "#a29b8b"; ctx.fillRect(x - 11, y - 40, 22, 8); ctx.fillRect(x - 11, y + 10, 22, 7);
    ctx.strokeStyle = "rgba(70,65,55,0.5)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 3, y - 30); ctx.lineTo(x + 2, y - 8); ctx.lineTo(x - 2, y + 8); ctx.stroke();
    ctx.fillStyle = "#5a8c46"; ctx.beginPath(); ctx.arc(x + 7, y - 36, 6, 0, 7); ctx.fill();
  } else if (p.type === "lamp") {
    ctx.fillStyle = "#4a3a28"; ctx.fillRect(x - 2, y - 26, 4, 30);
    const glow = night > 0.15;
    if (glow) {
      const g = ctx.createRadialGradient(x, y - 32, 2, x, y - 32, 70);
      g.addColorStop(0, "rgba(255,190,90,0.55)"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 32, 70, 0, 7); ctx.fill();
    }
    ctx.fillStyle = glow ? "#ffd98a" : "#cbb98a";
    rr(ctx, x - 6, y - 40, 12, 15, 3); ctx.fill();
    ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 2; ctx.stroke();
  } else if (p.type === "flowers") {
    const cols = ["#e86a92", "#f2d060", "#ffffff", "#b48ce0"];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[Math.floor(hash2(p.x, p.y + i, 3) * 4)];
      ctx.beginPath();
      ctx.arc(x + (hash2(i, p.x, 8) - 0.5) * 24, y + (hash2(i, p.y, 9) - 0.5) * 24, 2.6, 0, 7);
      ctx.fill();
    }
  }
}

function drawHouse(ctx, h, cam, night) {
  const x = h.x - cam.x, y = h.y - cam.y;
  if (x < -220 || y < -220 || x > VW + 220 || y > VH + 220) return;
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(x - h.w / 2 + 8, y - h.h / 2 + 10, h.w, h.h);
  ctx.fillStyle = "#e8dcc0";
  ctx.fillRect(x - h.w / 2, y - h.h / 2, h.w, h.h);
  ctx.strokeStyle = "#8a7350"; ctx.lineWidth = 3;
  ctx.strokeRect(x - h.w / 2, y - h.h / 2, h.w, h.h);
  // roof
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - h.w / 2 - 12, y - h.h / 2 + 6);
  ctx.lineTo(x, y - h.h / 2 - 42);
  ctx.lineTo(x + h.w / 2 + 12, y - h.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 2; ctx.stroke();
  // door + windows (lit at night)
  ctx.fillStyle = "#6b4a2a"; ctx.fillRect(x - 11, y + h.h / 2 - 34, 22, 34);
  ctx.fillStyle = night > 0.2 ? "#ffd98a" : "#9fc4d8";
  ctx.fillRect(x - h.w / 2 + 16, y - 6, 20, 20);
  ctx.fillRect(x + h.w / 2 - 36, y - 6, 20, 20);
  ctx.strokeStyle = "#8a7350"; ctx.lineWidth = 2;
  ctx.strokeRect(x - h.w / 2 + 16, y - 6, 20, 20);
  ctx.strokeRect(x + h.w / 2 - 36, y - 6, 20, 20);
  ctx.font = "600 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(40,30,18,0.85)";
  ctx.fillText(h.label, x, y + h.h / 2 + 18);
}

function drawCharacter(ctx, x, y, opts) {
  const { color, dir = 1, walk = 0, scale = 1, name, hpFrac = null, flash = false } = opts;
  const bob = Math.abs(Math.sin(walk)) * 3 * scale;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 15 * scale, 13 * scale, 5 * scale, 0, 0, 7); ctx.fill();
  // legs
  ctx.strokeStyle = "#3a3f4a"; ctx.lineWidth = 5 * scale; ctx.lineCap = "round";
  const sw = Math.sin(walk) * 7 * scale;
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y + 6 * scale); ctx.lineTo(x - 4 * scale + sw, y + 15 * scale);
  ctx.moveTo(x + 4 * scale, y + 6 * scale); ctx.lineTo(x + 4 * scale - sw, y + 15 * scale);
  ctx.stroke();
  // body (cloak/tunic)
  ctx.fillStyle = flash ? "#ffffff" : color;
  ctx.beginPath();
  ctx.moveTo(x - 11 * scale, y + 10 * scale - bob);
  ctx.quadraticCurveTo(x - 13 * scale, y - 12 * scale - bob, x, y - 14 * scale - bob);
  ctx.quadraticCurveTo(x + 13 * scale, y - 12 * scale - bob, x + 11 * scale, y + 10 * scale - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 1.5; ctx.stroke();
  // head
  ctx.fillStyle = flash ? "#fff" : "#f2c99a";
  ctx.beginPath(); ctx.arc(x, y - 20 * scale - bob, 8.5 * scale, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.stroke();
  // hair / hood
  ctx.fillStyle = flash ? "#fff" : (opts.hair || "#5a3a22");
  ctx.beginPath(); ctx.arc(x, y - 23 * scale - bob, 8.5 * scale, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  // eyes
  ctx.fillStyle = "#26221e";
  ctx.beginPath();
  ctx.arc(x + dir * 3.4 * scale - 2.6 * scale, y - 19 * scale - bob, 1.3 * scale, 0, 7);
  ctx.arc(x + dir * 3.4 * scale + 2.6 * scale, y - 19 * scale - bob, 1.3 * scale, 0, 7);
  ctx.fill();
  if (name) {
    ctx.font = "600 13px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    const w = ctx.measureText(name).width + 12;
    rr(ctx, x - w / 2, y - 48 * scale, w, 18, 8); ctx.fill();
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText(name, x, y - 48 * scale + 13.5);
  }
  if (hpFrac !== null && hpFrac < 1) {
    ctx.fillStyle = "rgba(0,0,0,0.6)"; rr(ctx, x - 20 * scale, y - 36 * scale, 40 * scale, 6, 3); ctx.fill();
    ctx.fillStyle = hpFrac > 0.35 ? "#62c95e" : "#e0503c";
    rr(ctx, x - 19 * scale, y - 35 * scale, 38 * scale * Math.max(0, hpFrac), 4, 2); ctx.fill();
  }
}

function drawEnemy(ctx, e, cam, t) {
  const x = e.x - cam.x, y = e.y - cam.y;
  if (x < -90 || y < -90 || x > VW + 90 || y > VH + 90) return;
  const flash = e.hitFlash > 0;
  if (e.kind === "slime") {
    const sq = 1 + Math.sin(e.phase * 2) * 0.14;
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath(); ctx.ellipse(x, y + 12, 16, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = flash ? "#fff" : e.color;
    ctx.beginPath(); ctx.ellipse(x, y, 17 * sq, 14 / sq, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 17 * sq, y - 1, 34 * sq, 12);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath(); ctx.ellipse(x - 6, y - 8, 6, 4, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = "#1e3a24";
    ctx.beginPath(); ctx.arc(x - 5, y - 2, 2.2, 0, 7); ctx.arc(x + 5, y - 2, 2.2, 0, 7); ctx.fill();
  } else if (e.kind === "wolf") {
    const dir = Math.cos(e.phase) > 0 ? 1 : -1;
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath(); ctx.ellipse(x, y + 12, 18, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = flash ? "#fff" : "#5d6a7d"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
    const sw = Math.sin(e.phase * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4); ctx.lineTo(x - 12 + sw, y + 14);
    ctx.moveTo(x + 10, y + 4); ctx.lineTo(x + 12 - sw, y + 14);
    ctx.stroke();
    ctx.fillStyle = flash ? "#fff" : e.color;
    ctx.beginPath(); ctx.ellipse(x, y, 19, 11, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + dir * 18, y - 6, 9, 0, 7); ctx.fill();
    ctx.beginPath(); // snout + ears
    ctx.moveTo(x + dir * 24, y - 8); ctx.lineTo(x + dir * 33, y - 3); ctx.lineTo(x + dir * 24, y - 1);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + dir * 13, y - 13); ctx.lineTo(x + dir * 15, y - 21); ctx.lineTo(x + dir * 19, y - 13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c0392b";
    ctx.beginPath(); ctx.arc(x + dir * 20, y - 8, 2, 0, 7); ctx.fill();
    ctx.strokeStyle = flash ? "#fff" : e.color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x - dir * 18, y - 3);
    ctx.quadraticCurveTo(x - dir * 28, y - 10, x - dir * 26, y - 18); ctx.stroke();
  } else if (e.kind === "skeleton") {
    drawCharacter(ctx, x, y, { color: flash ? "#fff" : "#cfc8b4", hair: "#e8e2d0", walk: e.phase, flash });
    ctx.strokeStyle = flash ? "#fff" : "#9a958a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 12, y - 4); ctx.lineTo(x + 24, y - 18); ctx.stroke();
    ctx.fillStyle = "#1a1a22";
    ctx.beginPath(); ctx.arc(x - 3, y - 20, 2.4, 0, 7); ctx.arc(x + 3, y - 20, 2.4, 0, 7); ctx.fill();
    ctx.fillStyle = "#ff5040";
    ctx.beginPath(); ctx.arc(x - 3, y - 20, 1.1, 0, 7); ctx.arc(x + 3, y - 20, 1.1, 0, 7); ctx.fill();
  } else if (e.kind === "brute") {
    const bob = Math.abs(Math.sin(e.phase)) * 4;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(x, y + 34, 34, 11, 0, 0, 7); ctx.fill();
    ctx.fillStyle = flash ? "#fff" : "#8fc3dd";
    ctx.beginPath(); ctx.ellipse(x, y - 6 - bob, 34, 40, 0, 0, 7); ctx.fill();
    ctx.fillStyle = flash ? "#fff" : "#dff2fa";
    ctx.beginPath(); ctx.ellipse(x, y + 6 - bob, 22, 28, 0, 0, 7); ctx.fill();
    // arms
    ctx.strokeStyle = flash ? "#fff" : "#7fb2cf"; ctx.lineWidth = 15; ctx.lineCap = "round";
    const sw = Math.sin(e.phase) * 10;
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 22 - bob); ctx.lineTo(x - 46, y + 16 + sw);
    ctx.moveTo(x + 30, y - 22 - bob); ctx.lineTo(x + 46, y + 16 - sw);
    ctx.stroke();
    // ice horns + head
    ctx.fillStyle = flash ? "#fff" : "#cfeaf6";
    ctx.beginPath(); ctx.arc(x, y - 48 - bob, 19, 0, 7); ctx.fill();
    ctx.fillStyle = "#eaf7fd";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 14, y - 60 - bob); ctx.lineTo(x + s * 34, y - 84 - bob); ctx.lineTo(x + s * 20, y - 52 - bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#14405e";
    ctx.beginPath(); ctx.arc(x - 7, y - 50 - bob, 3.2, 0, 7); ctx.arc(x + 7, y - 50 - bob, 3.2, 0, 7); ctx.fill();
    ctx.strokeStyle = "#14405e"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 38 - bob, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // name + big HP bar
    ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10,30,50,0.75)"; rr(ctx, x - 90, y - 122 - bob, 180, 34, 8); ctx.fill();
    ctx.fillStyle = "#cfeaf6"; ctx.fillText("❄ FROST BRUTE ❄", x, y - 108 - bob);
    ctx.fillStyle = "rgba(0,0,0,0.6)"; rr(ctx, x - 82, y - 102 - bob, 164, 8, 4); ctx.fill();
    ctx.fillStyle = "#5db9e8"; rr(ctx, x - 81, y - 101 - bob, 162 * Math.max(0, e.hp / e.maxHp), 6, 3); ctx.fill();
    return; // hp shown above
  }
  if (e.hp < e.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.6)"; rr(ctx, x - 20, y - 34, 40, 6, 3); ctx.fill();
    ctx.fillStyle = e.hp / e.maxHp > 0.35 ? "#62c95e" : "#e0503c";
    rr(ctx, x - 19, y - 33, 38 * Math.max(0, e.hp / e.maxHp), 4, 2); ctx.fill();
  }
}

function drawItem(ctx, it, cam, t) {
  if (it.taken) return;
  const x = it.x - cam.x, y = it.y - cam.y + Math.sin(t * 2.4 + it.id * 1.7) * 4;
  if (x < -40 || y < -40 || x > VW + 40 || y > VH + 40) return;
  const glowCol = it.kind === "shard" ? "255,140,60" : it.kind === "herb" ? "140,255,190" : "255,110,140";
  const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
  g.addColorStop(0, `rgba(${glowCol},0.65)`); g.addColorStop(1, `rgba(${glowCol},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill();
  if (it.kind === "shard") {
    ctx.fillStyle = "#ff8c3c";
    ctx.beginPath(); ctx.moveTo(x, y - 13); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 13); ctx.lineTo(x - 8, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 4.5, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 4.5, y);
    ctx.closePath(); ctx.fill();
  } else if (it.kind === "herb") {
    ctx.strokeStyle = "#2d9e5e"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (const a of [-0.6, 0, 0.6]) {
      ctx.beginPath(); ctx.moveTo(x, y + 10);
      ctx.quadraticCurveTo(x + Math.sin(a) * 10, y, x + Math.sin(a) * 14, y - 11); ctx.stroke();
    }
    ctx.fillStyle = "#c9ffe0";
    ctx.beginPath(); ctx.arc(x, y - 12, 4, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = "#e05070"; rr(ctx, x - 7, y - 8, 14, 18, 5); ctx.fill();
    ctx.fillStyle = "#8a5a2d"; ctx.fillRect(x - 4, y - 14, 8, 7);
    ctx.fillStyle = "#fff"; ctx.fillRect(x - 1.6, y - 4, 3.2, 10); ctx.fillRect(x - 5, y - 0.6, 10, 3.2);
  }
}

export function nightAmount(dayT) {
  // dayT 0..1, 0 = dawn, 0.5 = dusk
  const sun = Math.sin(dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5; // 1 at midday-ish
  return Math.max(0, Math.min(0.62, (0.42 - sun) * 1.5));
}

export function render(ctx, G) {
  const { world, cam, player, t } = G;
  const night = nightAmount(G.dayT);
  ctx.fillStyle = "#3d6b35"; ctx.fillRect(0, 0, VW, VH);
  drawTiles(ctx, G);
  for (const h of world.houses) drawHouse(ctx, h, cam, night);
  for (const it of world.items) drawItem(ctx, it, cam, t);

  // depth-sorted props + actors
  const drawables = [];
  for (const p of world.props) if (p.type !== "flowers") drawables.push({ y: p.y, fn: () => drawProp(ctx, p, cam, t, night) });
  for (const p of world.props) if (p.type === "flowers") drawProp(ctx, p, cam, t, night);
  for (const n of G.npcs) drawables.push({
    y: n.y, fn: () => drawCharacter(ctx, n.x - cam.x, n.y - cam.y,
      { color: n.color, name: `${n.name} · ${n.role}`, walk: t * 2 + n.x, dir: Math.sin(t * 0.4 + n.x) > 0 ? 1 : -1 }),
  });
  for (const e of G.enemies) if (!e.dead) drawables.push({ y: e.y, fn: () => drawEnemy(ctx, e, cam, t) });
  drawables.push({
    y: player.y, fn: () => {
      const x = player.x - cam.x, y = player.y - cam.y;
      const blink = player.hurtCd > 0 && Math.floor(t * 14) % 2 === 0;
      if (!blink) drawCharacter(ctx, x, y, {
        color: "#c0392b", hair: "#2e2018", walk: player.walkPhase, dir: player.dir,
        name: G.playerName,
      });
      // sword swing arc
      if (player.swingT > 0) {
        const p = 1 - player.swingT / 0.22;
        const a0 = player.swingAngle - 1.15 + p * 2.3;
        ctx.strokeStyle = player.blade >= 2 ? "rgba(255,150,60,0.95)" : "rgba(240,240,255,0.9)";
        ctx.lineWidth = player.blade >= 2 ? 7 : 5; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a0) * 16, y - 8 + Math.sin(a0) * 16);
        ctx.lineTo(x + Math.cos(a0) * 52, y - 8 + Math.sin(a0) * 52);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(x, y - 8, 44, a0 - 0.5, a0); ctx.stroke();
      } else {
        // sheathed sword at side
        ctx.strokeStyle = player.blade >= 2 ? "#ff9c4a" : "#cfd6e0"; ctx.lineWidth = 4; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + player.dir * 13, y - 2);
        ctx.lineTo(x + player.dir * 22, y + 14);
        ctx.stroke();
      }
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // click-to-move marker
  if (G.clickTarget) {
    const x = G.clickTarget.x - cam.x, y = G.clickTarget.y - cam.y;
    ctx.strokeStyle = "rgba(255,230,150,0.9)"; ctx.lineWidth = 2.5;
    const r = 9 + Math.sin(t * 6) * 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fillStyle = "#ffe696"; ctx.fill();
  }
  // quest marker beacon
  if (G.questMarker) {
    const x = G.questMarker.x - cam.x, y = G.questMarker.y - cam.y;
    if (x > -40 && x < VW + 40 && y > -80 && y < VH + 40) {
      const bob = Math.sin(t * 3.2) * 5;
      ctx.fillStyle = "#ffd23c";
      ctx.font = "bold 34px Georgia, serif"; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(90,60,0,0.9)"; ctx.lineWidth = 5;
      ctx.strokeText("!", x, y - 58 + bob);
      ctx.fillText("!", x, y - 58 + bob);
    }
  }
  // particles
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating texts
  ctx.font = "bold 16px Georgia, serif"; ctx.textAlign = "center";
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  // night overlay + lantern glow
  if (night > 0.02) {
    ctx.fillStyle = `rgba(10,16,48,${night})`;
    ctx.fillRect(0, 0, VW, VH);
    const pxp = player.x - cam.x, pyp = player.y - cam.y;
    const g = ctx.createRadialGradient(pxp, pyp, 10, pxp, pyp, 210);
    g.addColorStop(0, `rgba(255,190,100,${night * 0.5})`);
    g.addColorStop(1, "rgba(255,190,100,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pxp, pyp, 210, 0, 7); ctx.fill();
    // stars
    if (night > 0.3) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 70; i++) {
        const sx = hash2(i, 7, 42) * VW, sy = hash2(i, 13, 42) * VH * 0.6;
        ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + i));
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  // rain
  if (G.raining) {
    ctx.strokeStyle = "rgba(180,210,255,0.55)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (hash2(i, 3, 9) * (VW + 200) + t * 260) % (VW + 200) - 100;
      const ry = (hash2(i, 5, 9) * VH + t * 640) % VH;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(60,80,120,0.14)"; ctx.fillRect(0, 0, VW, VH);
  }
  // dawn/dusk tint
  const sun = Math.sin(G.dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  if (sun > 0.25 && sun < 0.55) {
    ctx.fillStyle = "rgba(255,140,60,0.10)"; ctx.fillRect(0, 0, VW, VH);
  }

  if (G.screen !== "title") drawHUD(ctx, G, night);
}

function drawHUD(ctx, G, night) {
  const p = G.player;
  // top-left: HP / XP / level
  ctx.fillStyle = "rgba(20,16,10,0.72)"; rr(ctx, 16, 14, 300, 86, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9b8";
  ctx.fillText(`${G.playerName}  ·  Lv ${p.level}`, 30, 40);
  ctx.fillStyle = "rgba(0,0,0,0.65)"; rr(ctx, 30, 50, 250, 16, 8); ctx.fill();
  ctx.fillStyle = p.hp / p.maxHp > 0.3 ? "#e0503c" : "#ff7a3c";
  rr(ctx, 31, 51, 248 * Math.max(0, p.hp / p.maxHp), 14, 7); ctx.fill();
  ctx.font = "bold 12.5px Georgia, serif"; ctx.fillStyle = "#fff";
  ctx.fillText(`HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 38, 62.5);
  ctx.fillStyle = "rgba(0,0,0,0.65)"; rr(ctx, 30, 72, 250, 10, 5); ctx.fill();
  ctx.fillStyle = "#5db9e8";
  rr(ctx, 31, 73, 248 * Math.min(1, p.xp / G.xpNeed), 8, 4); ctx.fill();
  ctx.fillStyle = "#cfe8ff"; ctx.font = "11.5px Georgia, serif";
  ctx.fillText(`XP ${p.xp} / ${G.xpNeed}`, 38, 81);

  // compass strip (top centre)
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  ctx.fillStyle = "rgba(20,16,10,0.6)"; rr(ctx, VW / 2 - 150, 14, 300, 34, 10); ctx.fill();
  ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    let rel = ((a - G.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const cx = VW / 2 + rel * 95;
    if (cx < VW / 2 - 140 || cx > VW / 2 + 140) continue;
    ctx.fillStyle = dirs[i] === "N" ? "#ff8c6a" : "#e8dcc0";
    ctx.fillText(dirs[i], cx, 37);
  }
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath(); ctx.moveTo(VW / 2, 50); ctx.lineTo(VW / 2 - 6, 60); ctx.lineTo(VW / 2 + 6, 60); ctx.closePath(); ctx.fill();
  // clock icon
  ctx.font = "15px Georgia, serif"; ctx.fillStyle = "#ffe9b8";
  ctx.fillText(night > 0.3 ? "🌙 night" : night > 0.05 ? "🌇 dusk/dawn" : "☀ day", VW / 2, 78);

  // quest tracker (top-right, above minimap)
  const q = currentQuest(G.quests);
  ctx.fillStyle = "rgba(20,16,10,0.72)"; rr(ctx, VW - 316, 14, 300, q ? 74 : 52, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,0.5)"; ctx.stroke();
  ctx.textAlign = "left";
  if (q) {
    ctx.font = "bold 15.5px Georgia, serif"; ctx.fillStyle = "#ffd23c";
    ctx.fillText(`⚔ ${q.title}`, VW - 300, 38);
    ctx.font = "14px Georgia, serif"; ctx.fillStyle = "#f2e8d0";
    const obj = G.quests.started ? q.objective(G.quests) : `Talk to ${q.giver}`;
    ctx.fillText(obj, VW - 300, 60);
    if (G.markerDist) {
      ctx.fillStyle = "#b8d8a8"; ctx.font = "13px Georgia, serif";
      ctx.fillText(`➤ ${G.markerDist} m`, VW - 300, 79);
    }
  } else {
    ctx.font = "bold 15.5px Georgia, serif"; ctx.fillStyle = "#ffd23c";
    ctx.fillText("🏆 Hero of Emberfall Vale", VW - 300, 38);
    ctx.font = "14px Georgia, serif"; ctx.fillStyle = "#f2e8d0";
    ctx.fillText("Free-roam: explore, fight, level up!", VW - 300, 60);
  }

  // minimap
  const mmW = 192, mmH = 144, mmX = VW - mmW - 16, mmY = 104;
  ctx.fillStyle = "rgba(20,16,10,0.75)"; rr(ctx, mmX - 5, mmY - 5, mmW + 10, mmH + 10, 10); ctx.fill();
  if (minimapCanvas) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(minimapCanvas, mmX, mmY, mmW, mmH);
    ctx.imageSmoothingEnabled = true;
  }
  ctx.strokeStyle = "rgba(255,220,150,0.6)"; ctx.lineWidth = 1.5;
  rr(ctx, mmX - 5, mmY - 5, mmW + 10, mmH + 10, 10); ctx.stroke();
  const dot = (wx, wy, col, r) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mmX + (wx / (W * TILE)) * mmW, mmY + (wy / (H * TILE)) * mmH, r, 0, 7);
    ctx.fill();
  };
  for (const n of G.npcs) dot(n.x, n.y, "#7ee08a", 3);
  for (const e of G.enemies) if (!e.dead && e.kind === "brute") dot(e.x, e.y, "#5db9e8", 4.5);
  if (G.questMarker) {
    const pulse = 3.5 + Math.sin(G.t * 5) * 1.4;
    dot(G.questMarker.x, G.questMarker.y, "#ffd23c", pulse);
  }
  dot(p.x, p.y, "#ffffff", 4);
  ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mmX + (p.x / (W * TILE)) * mmW, mmY + (p.y / (H * TILE)) * mmH, 4.5, 0, 7); ctx.stroke();

  // zone banner
  if (G.zoneBannerT > 0) {
    ctx.globalAlpha = Math.min(1, G.zoneBannerT);
    ctx.font = "bold 34px Georgia, serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(30,20,8,0.85)"; ctx.lineWidth = 6;
    ctx.strokeText(G.zoneName, VW / 2, 128);
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText(G.zoneName, VW / 2, 128);
    ctx.globalAlpha = 1;
  }

  // inventory bar (bottom centre)
  const inv = G.inv;
  const slots = [
    { icon: "◆", col: "#ff8c3c", label: `Shards ${inv.shards}` },
    { icon: "🌿", col: "#8cffb0", label: `Herbs ${inv.herbs}` },
    { icon: "🧪", col: "#ff8ca8", label: `Potions ${inv.potions} [Q]` },
    { icon: "🪙", col: "#ffd23c", label: `${inv.coins} coins` },
    { icon: "🗡", col: "#dfe8f2", label: p.blade >= 2 ? "Ember Blade" : "Wooden Sword" },
  ];
  const bw = 118, total = bw * slots.length + 8 * (slots.length - 1);
  let bx = VW / 2 - total / 2;
  for (const s of slots) {
    ctx.fillStyle = "rgba(20,16,10,0.72)"; rr(ctx, bx, VH - 62, bw, 48, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,220,150,0.4)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = "19px Georgia, serif"; ctx.textAlign = "center"; ctx.fillStyle = s.col;
    ctx.fillText(s.icon, bx + bw / 2, VH - 38);
    ctx.font = "12.5px Georgia, serif"; ctx.fillStyle = "#f2e8d0";
    ctx.fillText(s.label, bx + bw / 2, VH - 21);
    bx += bw + 8;
  }

  // controls hint (bottom-left)
  ctx.font = "13px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,240,210,0.85)";
  ctx.fillText("WASD / arrows / click: move   Space: attack   E: talk   Q: potion   M: mute", 16, VH - 16);

  // toasts
  let ty = 118;
  ctx.textAlign = "left";
  for (const toast of G.toasts) {
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.font = "bold 16px Georgia, serif";
    const w = ctx.measureText(toast.text).width + 28;
    ctx.fillStyle = "rgba(30,24,12,0.88)"; rr(ctx, 16, ty, w, 34, 9); ctx.fill();
    ctx.strokeStyle = "rgba(255,210,60,0.65)"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = "#ffe9b8";
    ctx.fillText(toast.text, 30, ty + 22);
    ctx.globalAlpha = 1;
    ty += 42;
  }

  // dialog box
  if (G.dialog) {
    const dw = 760, dx = VW / 2 - dw / 2, dy = VH - 208;
    ctx.fillStyle = "rgba(24,18,10,0.94)"; rr(ctx, dx, dy, dw, 122, 14); ctx.fill();
    ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = "bold 19px Georgia, serif"; ctx.textAlign = "left"; ctx.fillStyle = "#ffd23c";
    ctx.fillText(G.dialog.npc, dx + 26, dy + 36);
    ctx.font = "17.5px Georgia, serif"; ctx.fillStyle = "#f6eeda";
    wrapText(ctx, G.dialog.text, dx + 26, dy + 66, dw - 52, 24);
    ctx.font = "13px Georgia, serif"; ctx.fillStyle = "#c9b98f"; ctx.textAlign = "right";
    ctx.fillText("E / tap TALK to continue ▸", dx + dw - 22, dy + 106);
  }

  // joystick
  if (G.joy && G.joy.active) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.arc(G.joy.ox, G.joy.oy, 58, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,240,210,0.6)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "rgba(255,240,210,0.75)";
    ctx.beginPath(); ctx.arc(G.joy.ox + G.joy.dx * 56, G.joy.oy + G.joy.dy * 56, 26, 0, 7); ctx.fill();
  }

  // death / victory overlays
  if (G.screen === "dead") {
    ctx.fillStyle = "rgba(40,6,6,0.72)"; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = "center";
    ctx.font = "bold 56px Georgia, serif"; ctx.fillStyle = "#ff9c8a";
    ctx.fillText("You have fallen…", VW / 2, VH / 2 - 20);
    ctx.font = "20px Georgia, serif"; ctx.fillStyle = "#f2e8d0";
    ctx.fillText("The shrine flame pulls you back to Emberfall Village.", VW / 2, VH / 2 + 22);
  }
  if (G.screen === "victory") {
    ctx.fillStyle = "rgba(24,18,6,0.78)"; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = "center";
    ctx.font = "bold 58px Georgia, serif"; ctx.fillStyle = "#ffd23c";
    ctx.fillText("🏆 HERO OF EMBERFALL VALE 🏆", VW / 2, VH / 2 - 70);
    ctx.font = "21px Georgia, serif"; ctx.fillStyle = "#f6eeda";
    ctx.fillText("The Frost Brute is defeated and the shrine flame burns bright.", VW / 2, VH / 2 - 24);
    ctx.fillText(`Level ${p.level} · ${G.stats.kills} foes defeated · ${inv.coins} coins · ${Math.floor(G.playTime / 60)}m ${Math.floor(G.playTime % 60)}s`, VW / 2, VH / 2 + 14);
    ctx.font = "bold 19px Georgia, serif"; ctx.fillStyle = "#ffe9b8";
    ctx.fillText("Press E or tap TALK to keep exploring the vale ▸", VW / 2, VH / 2 + 62);
  }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      ctx.fillText(line, x, yy); line = ""; yy += lineH;
    }
    line += w + " ";
  }
  if (line) ctx.fillText(line, x, yy);
}

export { zoneAt };
