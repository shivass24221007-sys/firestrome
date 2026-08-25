import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { makePlayer, makeBot } from './entities.js';
import { createWorld, move } from './world.js';
import { rand, clamp, distance, normalize } from './utils.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = createInput(canvas);
    this.world = createWorld(CONFIG);
    this.running = false;
    this.last = 0;
    this.camera = { x: 0, y: 0 };
    this.reset();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  reset() {
    const c = CONFIG.world;
    this.player = makePlayer(c.width / 2, c.height / 2, CONFIG.player);
    this.bots = [];
    this.bullets = [];
    this.loot = [];
    this.particles = [];
    this.storm = { x: c.width / 2, y: c.height / 2, radius: CONFIG.storm.startRadius, time: 0 };
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;

    for (let i = 0; i < CONFIG.bot.count; i++) {
      const p = this.randomFreePoint();
      this.bots.push(makeBot(p.x, p.y, {
        hp: CONFIG.bot.hp,
        speed: rand(CONFIG.bot.speedMin, CONFIG.bot.speedMax)
      }));
    }

    for (let i = 0; i < CONFIG.loot.count; i++) {
      const p = this.randomFreePoint();
      this.loot.push({ x: p.x, y: p.y, type: Math.random() < .72 ? 'ammo' : 'med' });
    }
  }

  randomFreePoint() {
    for (let i = 0; i < 100; i++) {
      const p = { x: rand(90, this.world.width - 90), y: rand(90, this.world.height - 90) };
      if (distance(p.x, p.y, this.player.x, this.player.y) < 250) continue;
      return p;
    }
    return { x: 200, y: 200 };
  }

  start() {
    this.reset();
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  loop(t) {
    if (!this.running) {
      this.draw();
      return;
    }
    const dt = Math.min(.033, (t - this.last) / 1000 || 0);
    this.last = t;
    this.update(dt);
    this.draw();
    requestAnimationFrame(next => this.loop(next));
  }

  shoot(owner, angle, damage) {
    if (owner.ammo <= 0) return;
    owner.ammo--;
    this.bullets.push({
      x: owner.x + Math.cos(angle) * 25,
      y: owner.y + Math.sin(angle) * 25,
      vx: Math.cos(angle) * CONFIG.weapon.bulletSpeed,
      vy: Math.sin(angle) * CONFIG.weapon.bulletSpeed,
      life: CONFIG.weapon.life,
      owner, damage
    });
  }

  reload() {
    if (this.player.reload > 0 || this.player.ammo >= this.player.magazine || this.player.reserve <= 0) return;
    this.player.reload = 1.05;
  }

  damage(entity, amount) {
    entity.hp -= amount;
    if (entity.hp <= 0) {
      if (entity.type === 'player') {
        this.player.hp = 0;
        this.running = false;
        this.onEnd?.(false);
      } else {
        entity.dead = true;
        this.player.kills++;
      }
    }
  }

  update(dt) {
    const { keys, mouse } = this.input;
    const dx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    const dy = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0);
    const dir = normalize(dx, dy);
    move(this.world, this.player, dir.x * this.player.speed * dt, dir.y * this.player.speed * dt);

    if (this.input.consume('r')) this.reload();
    this.player.cooldown = Math.max(0, this.player.cooldown - dt);

    if (this.player.reload > 0) {
      this.player.reload -= dt;
      if (this.player.reload <= 0) {
        const n = Math.min(this.player.magazine - this.player.ammo, this.player.reserve);
        this.player.ammo += n;
        this.player.reserve -= n;
      }
    }

    const worldMouseX = mouse.x - this.w / 2 + this.camera.x;
    const worldMouseY = mouse.y - this.h / 2 + this.camera.y;
    const aim = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);

    if (mouse.down && this.player.reload <= 0 && this.player.cooldown <= 0) {
      if (this.player.ammo > 0) {
        this.shoot(this.player, aim, CONFIG.weapon.damage);
        this.player.cooldown = CONFIG.player.fireRate;
      } else {
        this.reload();
      }
    }

    for (const bot of this.bots) {
      if (bot.dead) continue;
      bot.cooldown -= dt;
      const angle = Math.atan2(this.player.y - bot.y, this.player.x - bot.x);
      const d = distance(bot.x, bot.y, this.player.x, this.player.y);
      bot.angle = angle;

      if (d > 360) {
        move(this.world, bot, Math.cos(angle) * bot.speed * dt, Math.sin(angle) * bot.speed * dt);
      } else if (d < 170) {
        move(this.world, bot, -Math.cos(angle) * bot.speed * .6 * dt, -Math.sin(angle) * bot.speed * .6 * dt);
      } else if (Math.random() < .02) {
        move(this.world, bot, Math.cos(angle + Math.PI / 2) * bot.speed * dt, Math.sin(angle + Math.PI / 2) * bot.speed * dt);
      }

      if (d < 650 && bot.cooldown <= 0) {
        this.shoot(bot, angle, CONFIG.bot.damage);
        bot.cooldown = rand(.6, 1.15);
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let remove = b.life <= 0;
      if (!remove) {
        if (b.owner === this.player) {
          const target = this.bots.find(e => !e.dead && distance(b.x, b.y, e.x, e.y) < e.r + 4);
          if (target) { this.damage(target, b.damage); remove = true; }
        } else if (distance(b.x, b.y, this.player.x, this.player.y) < this.player.r + 4) {
          this.damage(this.player, b.damage);
          remove = true;
        }
      }
      if (remove) this.bullets.splice(i, 1);
    }

    for (let i = this.loot.length - 1; i >= 0; i--) {
      const item = this.loot[i];
      if (distance(item.x, item.y, this.player.x, this.player.y) < 32) {
        if (item.type === 'ammo') this.player.reserve = Math.min(180, this.player.reserve + 45);
        else this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
        this.loot.splice(i, 1);
      }
    }

    this.storm.time += dt;
    const progress = clamp(this.storm.time / CONFIG.storm.duration, 0, 1);
    this.storm.radius = CONFIG.storm.startRadius +
      (CONFIG.storm.endRadius - CONFIG.storm.startRadius) * progress;

    if (distance(this.player.x, this.player.y, this.storm.x, this.storm.y) > this.storm.radius) {
      this.damage(this.player, 7 * dt);
    }

    this.bots = this.bots.filter(b => !b.dead);
    if (this.bots.length === 0) {
      this.running = false;
      this.onEnd?.(true);
    }

    this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * 8);
    this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * 8);
  }

  drawCharacter(e, color) {
    const ctx = this.ctx;
    const angle = e.type === 'player'
      ? Math.atan2(this.input.mouse.y - this.h / 2 + this.camera.y - e.y,
                   this.input.mouse.x - this.w / 2 + this.camera.x - e.x)
      : e.angle;

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#080c12';
    ctx.beginPath(); ctx.arc(0, 0, e.r + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#202a34';
    ctx.fillRect(7, -4, 30, 8);
    ctx.restore();

    if (e.type === 'bot') {
      ctx.fillStyle = '#101820';
      ctx.fillRect(e.x - 20, e.y - e.r - 13, 40, 5);
      ctx.fillStyle = '#62e58b';
      ctx.fillRect(e.x - 20, e.y - e.r - 13, 40 * clamp(e.hp / e.maxHp, 0, 1), 5);
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.translate(this.w / 2 - this.camera.x, this.h / 2 - this.camera.y);

    ctx.fillStyle = '#193827';
    ctx.fillRect(0, 0, this.world.width, this.world.height);

    ctx.strokeStyle = '#294d39';
    ctx.lineWidth = 2;
    for (let i = 0; i < this.world.width; i += 80) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, this.world.height); ctx.stroke();
    }
    for (let i = 0; i < this.world.height; i += 80) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(this.world.width, i); ctx.stroke();
    }

    for (const o of this.world.rocks) {
      ctx.fillStyle = '#35483b';
      ctx.fillRect(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h);
      ctx.fillStyle = '#425846';
      ctx.fillRect(o.x - o.w / 2 + 6, o.y - o.h / 2 + 6, o.w - 12, o.h - 12);
    }

    for (const item of this.loot) {
      ctx.fillStyle = item.type === 'ammo' ? '#4fc3f7' : '#62e59b';
      ctx.fillRect(item.x - 9, item.y - 9, 18, 18);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(-100, -100, this.world.width + 200, this.world.height + 200);
    ctx.arc(this.storm.x, this.storm.y, this.storm.radius, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(87,55,125,.62)';
    ctx.fill('evenodd');
    ctx.restore();

    ctx.strokeStyle = '#d8adff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(this.storm.x, this.storm.y, this.storm.radius, 0, Math.PI * 2); ctx.stroke();

    for (const b of this.bullets) {
      ctx.fillStyle = b.owner === this.player ? '#ffe08a' : '#ff695c';
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
    }

    for (const bot of this.bots) this.drawCharacter(bot, '#e85b55');
    this.drawCharacter(this.player, '#55d9ff');
    ctx.restore();

    this.drawHud();
  }

  drawHud() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(7,16,24,.88)';
    ctx.fillRect(16, 16, 310, 100);
    ctx.fillStyle = '#fff';
    ctx.font = '900 20px system-ui';
    ctx.fillText('FIRESTORM', 30, 43);
    ctx.font = '13px system-ui';
    ctx.fillText(`SURVIVORS  ${this.bots.length + 1}     KILLS  ${this.player.kills}`, 30, 66);

    ctx.fillStyle = '#17232d';
    ctx.fillRect(30, 80, 180, 11);
    ctx.fillStyle = this.player.hp > 35 ? '#55d67a' : '#ff5b55';
    ctx.fillRect(30, 80, 180 * clamp(this.player.hp / this.player.maxHp, 0, 1), 11);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${Math.ceil(this.player.hp)} HP`, 220, 90);

    ctx.textAlign = 'right';
    ctx.font = '900 28px system-ui';
    ctx.fillText(this.player.reload > 0 ? 'RELOADING' : `${this.player.ammo} / ${this.player.reserve}`, this.w - 25, this.h - 52);
    ctx.font = '12px system-ui';
    ctx.fillStyle = '#aab7c5';
    ctx.fillText('WASD MOVE  •  CLICK FIRE  •  R RELOAD', this.w - 25, this.h - 27);

    ctx.textAlign = 'left';
    ctx.fillStyle = distance(this.player.x, this.player.y, this.storm.x, this.storm.y) > this.storm.radius ? '#ff675d' : '#bfe8ff';
    ctx.font = '700 14px system-ui';
    ctx.fillText(
      distance(this.player.x, this.player.y, this.storm.x, this.storm.y) > this.storm.radius
        ? '⚠ OUTSIDE SAFE ZONE'
        : 'SAFE ZONE',
      30, this.h - 27
    );
  }
}
