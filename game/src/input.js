// Keyboard and mouse input for Kampung Cup. Everything the player can press is gathered here
// into one small state object the match reads each step; nothing else touches the DOM events.

export const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
  passPressed: false,
  switchPressed: false,
  shootHeld: false,
  enterPressed: false,
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
};

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

/** The player's movement direction as a unit vector (screen space: home attacks right). */
export function moveVector() {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

/** Consume a one-shot press (pass, switch, enter) so a held key fires only once. */
export function takePress(name) {
  if (!input[name]) return false;
  input[name] = false;
  return true;
}

/** Attach the listeners to the window and the canvas; call once at boot. */
export function bindInput(canvas) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = true;
    if (event.code === 'KeyX' || event.code === 'KeyL') input.passPressed = true;
    if (event.code === 'KeyC' || event.code === 'KeyK') input.switchPressed = true;
    if (event.code === 'KeyZ' || event.code === 'KeyJ') input.shootHeld = true;
    if (event.code === 'Enter') input.enterPressed = true;
    if (mapped || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
    if (event.code === 'KeyZ' || event.code === 'KeyJ') input.shootHeld = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 800;
  });
  canvas.addEventListener('pointerdown', () => { input.mouseDown = true; input.shootHeld = true; });
  window.addEventListener('pointerup', () => { input.mouseDown = false; input.shootHeld = false; });
}
