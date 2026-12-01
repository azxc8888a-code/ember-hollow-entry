// Keyboard + mouse input for Ember Hollow.
// Tracks held movement keys and turns one-shot presses into an event queue
// that main.js drains each frame. No game rules live here.

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    mouseX: 0,
    mouseY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseDown: false,
    clicked: false,
    pressed,
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
      input.clicked = false;
    },
  };

  const MOVE_KEYS = {
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
  };

  function refreshDirections() {
    input.left = input.right = input.up = input.down = false;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (dir) input[dir] = true;
    }
  }

  window.addEventListener('keydown', (ev) => {
    // Keep arrows/space from scrolling the page.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) {
      ev.preventDefault();
    }
    if (!ev.repeat) pressed.add(ev.code);
    held.add(ev.code);
    refreshDirections();
  });

  window.addEventListener('keyup', (ev) => {
    held.delete(ev.code);
    refreshDirections();
  });

  window.addEventListener('blur', () => {
    held.clear();
    refreshDirections();
  });

  canvas.addEventListener('mousemove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((ev.clientY - rect.top) / rect.height) * canvas.height;
  });

  canvas.addEventListener('mousedown', (ev) => {
    input.mouseDown = true;
    input.clicked = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((ev.clientY - rect.top) / rect.height) * canvas.height;
  });

  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  return input;
}
