// Ember Clash — all drawing: stage, fighters, projectiles, HUD, banners,
// menu. Reads game state, writes only pixels.
import { ARENA, MAX_HEALTH, MAX_METER } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStage(ctx, time) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.GROUND_Y);
  sky.addColorStop(0, '#2b1a4a');
  sky.addColorStop(0.55, '#7a2d4d');
  sky.addColorStop(1, '#e8703a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.WIDTH, ARENA.GROUND_Y + 2);

  // Low sun.
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(640, 520, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.arc(640, 520, 88, 0, Math.PI * 2);
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Far mountains.
  ctx.fillStyle = '#4a2350';
  ctx.beginPath();
  ctx.moveTo(0, ARENA.GROUND_Y);
  ctx.lineTo(180, 430); ctx.lineTo(360, 560); ctx.lineTo(560, 420);
  ctx.lineTo(760, 570); ctx.lineTo(980, 440); ctx.lineTo(1160, 560);
  ctx.lineTo(1280, 470); ctx.lineTo(1280, ARENA.GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Near ridge + torches.
  ctx.fillStyle = '#33182e';
  ctx.beginPath();
  ctx.moveTo(0, ARENA.GROUND_Y);
  ctx.lineTo(240, 600); ctx.lineTo(520, 650); ctx.lineTo(820, 600);
  ctx.lineTo(1080, 650); ctx.lineTo(1280, 610); ctx.lineTo(1280, ARENA.GROUND_Y);
  ctx.closePath();
  ctx.fill();
  for (const tx of [120, 1160]) {
    const flick = Math.sin(time / 130 + tx) * 3;
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(tx - 4, 560, 8, 90);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.arc(tx, 552 + flick, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(tx, 552 + flick, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floor.
  const floor = ctx.createLinearGradient(0, ARENA.GROUND_Y, 0, ARENA.HEIGHT);
  floor.addColorStop(0, '#6b4a2f');
  floor.addColorStop(1, '#3d2716');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.GROUND_Y, ARENA.WIDTH, ARENA.HEIGHT - ARENA.GROUND_Y);
  ctx.fillStyle = '#7d5a38';
  ctx.fillRect(0, ARENA.GROUND_Y, ARENA.WIDTH, 6);
  // Arena edge lines.
  ctx.strokeStyle = 'rgba(255,176,32,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ARENA.LEFT_WALL, ARENA.GROUND_Y + 26);
  ctx.lineTo(ARENA.RIGHT_WALL, ARENA.GROUND_Y + 26);
  ctx.stroke();
}

// --- Fighters ---------------------------------------------------------------

function drawKestrel(ctx, f, time) {
  const d = f.def;
  const bob = f.state === 'idle' ? Math.sin(time / 300 + f.side) * 3 : 0;
  const lean = f.state === 'hitstun' ? -0.22 : f.state === 'attack' && f.move === 'kick' ? 0.14 : 0;
  ctx.save();
  ctx.translate(f.x, f.y + bob);
  if (f.state === 'ko') {
    ctx.rotate(-Math.PI / 2.4 * f.facing);
    ctx.translate(0, -d.height / 2 + 14);
  } else {
    ctx.rotate(lean * f.facing);
  }
  // Draw at the 178px-tall base art, scaled to the fighter's real height.
  const artScale = d.height / 178;
  ctx.scale(f.facing * artScale, artScale);
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : d.color;
  const dark = flash ? '#ffd9d9' : d.dark;

  // Legs.
  const step = f.state === 'walk' ? Math.sin(time / 90) * 10 : 0;
  ctx.fillStyle = dark;
  ctx.fillRect(-16, -58 + Math.max(0, step), 12, 58 - Math.max(0, step));
  ctx.fillRect(6, -58 + Math.max(0, -step), 12, 58 - Math.max(0, -step));
  ctx.fillStyle = d.accent;
  ctx.fillRect(-18, -8, 16, 8);
  ctx.fillRect(4, -8, 16, 8);

  // Wing cape behind the body.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-8, -150);
  ctx.quadraticCurveTo(-52, -110, -34, -52);
  ctx.quadraticCurveTo(-18, -90, -8, -84);
  ctx.closePath();
  ctx.fill();

  // Torso.
  ctx.fillStyle = body;
  roundRect(ctx, -24, -158, 48, 104, 14);
  ctx.fill();
  ctx.fillStyle = d.accent;
  ctx.fillRect(-24, -118, 48, 8);

  // Attack limbs.
  if (f.state === 'attack' && f.move === 'jab') {
    ctx.fillStyle = body;
    ctx.fillRect(20, -142, 62, 14);
    ctx.fillStyle = d.accent;
    ctx.fillRect(74, -146, 14, 22);
  } else if (f.state === 'attack' && f.move === 'kick') {
    ctx.fillStyle = dark;
    ctx.fillRect(16, -96, 92, 16);
    ctx.fillStyle = d.accent;
    ctx.fillRect(100, -102, 16, 28);
  } else if (f.state === 'attack' && f.move === 'special') {
    ctx.fillStyle = body;
    ctx.fillRect(20, -150, 48, 12);
    ctx.fillRect(20, -128, 48, 12);
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(76, -138, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block' || f.state === 'blockstun') {
    ctx.fillStyle = body;
    ctx.fillRect(14, -148, 14, 44);
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(26, -152, 6, 52);
  } else if (f.state === 'win') {
    ctx.fillStyle = body;
    ctx.fillRect(8, -196, 12, 48);
  } else {
    ctx.fillStyle = body;
    ctx.fillRect(16, -146, 12, 40);
  }

  // Head: hawk mask + crest.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(4, -172, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-14, -182);
  ctx.quadraticCurveTo(2, -206, 22, -184);
  ctx.lineTo(18, -172);
  ctx.lineTo(-12, -170);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.moveTo(20, -176);
  ctx.lineTo(38, -170);
  ctx.lineTo(20, -164);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(10, -176, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBramble(ctx, f, time) {
  const d = f.def;
  const bob = f.state === 'idle' ? Math.sin(time / 340 + f.side * 2) * 2 : 0;
  const lean = f.state === 'hitstun' ? -0.2 : f.state === 'attack' && f.move === 'kick' ? 0.12 : 0;
  ctx.save();
  ctx.translate(f.x, f.y + bob);
  if (f.state === 'ko') {
    ctx.rotate(-Math.PI / 2.4 * f.facing);
    ctx.translate(0, -d.height / 2 + 14);
  } else {
    ctx.rotate(lean * f.facing);
  }
  // Draw at the 158px-tall base art, scaled to the fighter's real height.
  const artScale = d.height / 158;
  ctx.scale(f.facing * artScale, artScale);
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : d.color;
  const dark = flash ? '#d9ffd9' : d.dark;

  // Legs: wide stance.
  const step = f.state === 'walk' ? Math.sin(time / 110) * 8 : 0;
  ctx.fillStyle = dark;
  ctx.fillRect(-38, -52 + Math.max(0, step), 20, 52 - Math.max(0, step));
  ctx.fillRect(18, -52 + Math.max(0, -step), 20, 52 - Math.max(0, -step));
  ctx.fillStyle = d.accent;
  ctx.fillRect(-40, -8, 24, 8);
  ctx.fillRect(16, -8, 24, 8);

  // Leaf shoulders.
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.ellipse(-38, -128, 20, 12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(38, -128, 20, 12, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Bulky torso with bark lines.
  ctx.fillStyle = body;
  roundRect(ctx, -46, -140, 92, 92, 18);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -136); ctx.lineTo(-14, -56);
  ctx.moveTo(8, -136); ctx.lineTo(14, -56);
  ctx.moveTo(30, -128); ctx.lineTo(26, -64);
  ctx.stroke();

  // Attack limbs.
  if (f.state === 'attack' && f.move === 'jab') {
    ctx.fillStyle = body;
    ctx.fillRect(40, -128, 56, 20);
    ctx.fillStyle = d.accent;
    ctx.fillRect(88, -134, 16, 32);
  } else if (f.state === 'attack' && f.move === 'kick') {
    ctx.fillStyle = dark;
    ctx.fillRect(36, -84, 96, 22);
    ctx.fillStyle = d.accent;
    ctx.fillRect(124, -92, 18, 38);
  } else if (f.state === 'attack' && f.move === 'special') {
    ctx.fillStyle = body;
    ctx.fillRect(40, -136, 48, 16);
    ctx.fillRect(40, -112, 48, 16);
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(96, -124, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block' || f.state === 'blockstun') {
    ctx.fillStyle = body;
    ctx.fillRect(38, -136, 18, 52);
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(54, -140, 6, 60);
  } else if (f.state === 'win') {
    ctx.fillStyle = body;
    ctx.fillRect(28, -184, 16, 52);
  } else {
    ctx.fillStyle = body;
    ctx.fillRect(38, -130, 16, 44);
  }

  // Head: flat top, thorn crown, heavy brow.
  ctx.fillStyle = d.skin;
  roundRect(ctx, -26, -176, 52, 40, 10);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.fillRect(-26, -176, 52, 12);
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.moveTo(-18, -176); ctx.lineTo(-12, -192); ctx.lineTo(-6, -176);
  ctx.moveTo(0, -176); ctx.lineTo(6, -194); ctx.lineTo(12, -176);
  ctx.moveTo(14, -176); ctx.lineTo(20, -190); ctx.lineTo(24, -176);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(2, -162, 18, 5);
  ctx.beginPath();
  ctx.arc(14, -156, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFighter(ctx, f, time) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.GROUND_Y + 8, f.def.width * 0.7, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'kestrel') drawKestrel(ctx, f, time);
  else drawBramble(ctx, f, time);
}

export function drawProjectile(ctx, p, time) {
  const pulse = 1 + Math.sin(time / 60) * 0.15;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius + 6, 0, Math.PI * 2);
  ctx.globalAlpha = 0.4;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- HUD --------------------------------------------------------------------

function drawHealthBar(ctx, x, y, w, f, flip) {
  ctx.fillStyle = '#1a1a1a';
  roundRect(ctx, x - 3, y - 3, w + 6, 30, 6);
  ctx.fill();
  const ratio = Math.max(0, f.hp / MAX_HEALTH);
  const fillW = w * ratio;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#ffcf3f');
  grad.addColorStop(0.5, '#ff5a3c');
  grad.addColorStop(1, '#c81e1e');
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + w - fillW, y, fillW, 24, 4);
  } else {
    roundRect(ctx, x, y, fillW, 24, 4);
  }
  ctx.fill();
  // Meter bar underneath.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(x, y + 32, w, 8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x, y + 32, w * (f.meter / MAX_METER), 8);
}

export function drawHud(ctx, fighters, timerSeconds, roundNumber) {
  const [p1, p2] = fighters;
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText(p1.def.name, 40, 34);
  ctx.fillText(p1.def.name, 40, 34);
  ctx.textAlign = 'right';
  ctx.strokeText(p2.def.name, 1240, 34);
  ctx.fillText(p2.def.name, 1240, 34);

  drawHealthBar(ctx, 40, 44, 480, p1, false);
  drawHealthBar(ctx, 760, 44, 480, p2, true);

  // Timer.
  ctx.fillStyle = '#1a1a1a';
  roundRect(ctx, 592, 30, 96, 64, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = 3;
  roundRect(ctx, 592, 30, 96, 64, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timerSeconds))), 640, 76);

  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffb020' : '#3a3a3a';
    ctx.beginPath();
    ctx.arc(56 + i * 30, 96, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffb020' : '#3a3a3a';
    ctx.beginPath();
    ctx.arc(1224 - i * 30, 96, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${roundNumber}`, 640, 116);

  // Special-ready hint.
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'left';
  if (p1.meter >= 25 && p1.specialCooldown <= 0) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('SPECIAL READY  [H]', 40, 128);
  }
  ctx.textAlign = 'right';
  if (p2.meter >= 25 && p2.specialCooldown <= 0) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('[NUM 3]  SPECIAL READY', 1240, 128);
  }
}

// --- Banners / screens ------------------------------------------------------

export function drawBanner(ctx, text, subtext) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 110px Arial, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText(text, 640, 360);
  const grad = ctx.createLinearGradient(0, 280, 0, 370);
  grad.addColorStop(0, '#ffd23f');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.fillText(text, 640, 360);
  if (subtext) {
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeText(subtext, 640, 420);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(subtext, 640, 420);
  }
  ctx.restore();
}

export function drawMenu(ctx, cpuMode, time) {
  ctx.fillStyle = 'rgba(20,8,32,0.72)';
  ctx.fillRect(0, 0, ARENA.WIDTH, ARENA.HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText('EMBER CLASH', 640, 200);
  const grad = ctx.createLinearGradient(0, 130, 0, 210);
  grad.addColorStop(0, '#ffd23f');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 200);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Two ember-forged rivals. One arena. First to two rounds.', 640, 250);

  // Fighter cards.
  const cards = [
    { name: 'KESTREL', color: '#e5484d', blurb: 'Fast jabs, high jumps', keys: 'WASD move · F jab · G kick · H fireball' },
    { name: 'BRAMBLE', color: '#3fae5a', blurb: 'Slow, heavy, long reach', keys: 'Arrows move · NUM 1 jab · NUM 2 kick · NUM 3 fireball' },
  ];
  cards.forEach((c, i) => {
    const x = 190 + i * 520;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, 300, 480, 170, 12);
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 4;
    roundRect(ctx, x, 300, 480, 170, 12);
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText(c.name, x + 240, 350);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText(c.blurb, x + 240, 386);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(c.keys, x + 240, 420);
  });

  // Start button.
  const pulse = 1 + Math.sin(time / 250) * 0.03;
  ctx.save();
  ctx.translate(640, 560);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffb020';
  roundRect(ctx, -170, -34, 340, 68, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('FIGHT  (Enter)', 0, 12);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText(`P2 CPU opponent: ${cpuMode ? 'ON  (press C to toggle)' : 'OFF  (press C to toggle)'}`, 640, 640);
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Hold AWAY from your rival to BLOCK · Fireball costs 25 meter · Best of 3 rounds', 640, 676);
}

export function drawMatchEnd(ctx, winner, time) {
  ctx.fillStyle = 'rgba(20,8,32,0.6)';
  ctx.fillRect(0, 0, ARENA.WIDTH, ARENA.HEIGHT);
  drawBanner(ctx, `${winner.def.name} WINS`, 'Press R for a rematch — or click anywhere');
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${winner.def.name} — ${winner.def.title}`, 640, 470);
}
