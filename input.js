export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };

  addEventListener('keydown', e => keys.add(e.key.toLowerCase()));
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  canvas.addEventListener('mousedown', () => mouse.down = true);
  addEventListener('mouseup', () => mouse.down = false);

  return {
    keys,
    mouse,
    down(key) { return keys.has(key); },
    consume(key) {
      if (!keys.has(key)) return false;
      keys.delete(key);
      return true;
    }
  };
}
