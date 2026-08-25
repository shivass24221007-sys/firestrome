export function makePlayer(x, y, cfg) {
  return {
    type: 'player', x, y, r: 18,
    hp: cfg.hp, maxHp: cfg.hp,
    ammo: cfg.magazine, magazine: cfg.magazine, reserve: cfg.reserve,
    speed: cfg.speed, cooldown: 0, reload: 0, kills: 0
  };
}

export function makeBot(x, y, cfg) {
  return {
    type: 'bot', x, y, r: 16,
    hp: cfg.hp, maxHp: cfg.hp,
    speed: cfg.speed, cooldown: Math.random(),
    angle: 0, strafe: Math.random() < .5 ? -1 : 1
  };
}
