// Keyboard and mouse input: held keys, pressed-this-frame keys, and mouse clicks.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, mouseClicked: false, mouseDown: false,
    pressed: new Set(), keys: new Set(),
  };
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };
  window.addEventListener('keydown', (event) => {
    input.keys.add(event.code);
    const mapped = keyMap[event.code];
    if (mapped) { input[mapped] = true; event.preventDefault(); }
    if (!event.repeat) input.pressed.add(event.code);
    if (['Space', 'KeyE', 'KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyR', 'Enter'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    const mapped = keyMap[event.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouseDown = true;
    input.mouseClicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return input;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
