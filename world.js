import { rand } from './utils.js';

export function createWorld(cfg) {
  const rocks = [];
  for (let i = 0; i < 40; i++) {
    rocks.push({
      x: rand(100, cfg.world.width - 100),
      y: rand(100, cfg.world.height - 100),
      w: rand(55, 145),
      h: rand(45, 125)
    });
  }

  return {
    width: cfg.world.width,
    height: cfg.world.height,
    rocks
  };
}

export function blocked(world, x, y, r) {
  if (x < r || y < r || x > world.width - r || y > world.height - r) return true;
  return world.rocks.some(o =>
    x > o.x - o.w / 2 - r &&
    x < o.x + o.w / 2 + r &&
    y > o.y - o.h / 2 - r &&
    y < o.y + o.h / 2 + r
  );
}

export function move(world, entity, dx, dy) {
  const nx = entity.x + dx;
  const ny = entity.y + dy;
  if (!blocked(world, nx, entity.y, entity.r)) entity.x = nx;
  if (!blocked(world, entity.x, ny, entity.r)) entity.y = ny;
}
