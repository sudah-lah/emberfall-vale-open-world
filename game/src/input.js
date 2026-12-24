// Emberfall Vale — keyboard, mouse click-to-move and touch joystick.
export function createInput(canvas, hooks) {
  const input = {
    keys: new Set(),
    clickTarget: null,      // world coords, set by main via hook conversion
    joy: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 },
    attackQueued: false,
    talkQueued: false,
    potionQueued: false,
  };
  const MOVE_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  window.addEventListener("keydown", (e) => {
    if (MOVE_KEYS.includes(e.code) || e.code === "Space") e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === "Space" || e.code === "KeyJ" || e.code === "KeyX") input.attackQueued = true;
    if (e.code === "KeyE" || e.code === "Enter") input.talkQueued = true;
    if (e.code === "KeyQ" || e.code === "KeyH") input.potionQueued = true;
    if (e.code === "KeyM") hooks.onMute();
    if (MOVE_KEYS.includes(e.code)) input.clickTarget = null;
    hooks.onAnyInput();
  });
  window.addEventListener("keyup", (e) => input.keys.delete(e.code));

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };

  canvas.addEventListener("pointerdown", (e) => {
    hooks.onAnyInput();
    const p = toCanvas(e);
    if (e.pointerType === "touch" && p.x < canvas.width * 0.55) {
      input.joy = { active: true, id: e.pointerId, ox: p.x, oy: p.y, dx: 0, dy: 0 };
      input.clickTarget = null;
    } else if (e.pointerType === "mouse") {
      input.clickTarget = hooks.screenToWorld(p.x, p.y);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (input.joy.active && e.pointerId === input.joy.id) {
      const p = toCanvas(e);
      let dx = p.x - input.joy.ox, dy = p.y - input.joy.oy;
      const d = Math.hypot(dx, dy), max = 56;
      if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
      input.joy.dx = dx / max; input.joy.dy = dy / max;
    }
  });
  const endPointer = (e) => {
    if (input.joy.active && e.pointerId === input.joy.id) {
      input.joy.active = false; input.joy.dx = 0; input.joy.dy = 0;
    }
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  // Movement vector from keys or joystick, normalised.
  input.vector = () => {
    let x = 0, y = 0;
    const k = input.keys;
    if (k.has("KeyA") || k.has("ArrowLeft")) x -= 1;
    if (k.has("KeyD") || k.has("ArrowRight")) x += 1;
    if (k.has("KeyW") || k.has("ArrowUp")) y -= 1;
    if (k.has("KeyS") || k.has("ArrowDown")) y += 1;
    if (x || y) { const d = Math.hypot(x, y); return { x: x / d, y: y / d }; }
    if (input.joy.active && (Math.abs(input.joy.dx) > 0.12 || Math.abs(input.joy.dy) > 0.12)) {
      return { x: input.joy.dx, y: input.joy.dy };
    }
    return { x: 0, y: 0 };
  };
  return input;
}
