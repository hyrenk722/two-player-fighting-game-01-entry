// Ember Clash — particles and floating text: hit sparks, projectile trails,
// dust, damage numbers. Pure visual feedback, no gameplay state.
export class Fx {
  constructor() {
    this.sparks = [];
    this.numbers = [];
  }

  spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: 14 + Math.floor(Math.random() * 10),
        maxLife: 24,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  spawnTrail(x, y) {
    this.sparks.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: 0, vy: 0,
      life: 10, maxLife: 10,
      color: '#ff9a3d',
      size: 4 + Math.random() * 3,
    });
  }

  spawnDust(x, y) {
    for (let i = 0; i < 5; i += 1) {
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vx: (Math.random() - 0.5) * 2,
        vy: -0.5 - Math.random(),
        life: 12, maxLife: 12,
        color: '#8a6f4d',
        size: 3 + Math.random() * 3,
      });
    }
  }

  spawnDamageNumber(x, y, text, color) {
    this.numbers.push({ x, y, text, color, life: 40, maxLife: 40 });
  }

  update() {
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.15;
      s.life -= 1;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.numbers.length - 1; i >= 0; i -= 1) {
      const n = this.numbers[i];
      n.y -= 1.2;
      n.life -= 1;
      if (n.life <= 0) this.numbers.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    for (const n of this.numbers) {
      ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1a1a1a';
      ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
    }
    ctx.globalAlpha = 1;
  }
}
