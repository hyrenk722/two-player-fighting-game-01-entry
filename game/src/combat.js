// Ember Clash — combat resolution: hitboxes, blocking, projectiles, sparks.
// Decides what lands; render.js only shows it.
import { ARENA, MAX_METER, MOVES } from './config.js';
import { isAttackActive, isBlocking, moveDamage, takeHit } from './fighters.js';

export function attackHitbox(f) {
  const m = MOVES[f.move];
  const reach = m.range;
  const front = f.x + (f.def.width / 2) * f.facing;
  const x = f.facing === 1 ? front : front - reach;
  return {
    x,
    y: f.y - f.def.height * 0.72,
    w: reach,
    h: 46,
  };
}

function hitboxHitsBody(box, f) {
  const half = f.def.width / 2;
  return (
    box.x < f.x + half &&
    box.x + box.w > f.x - half &&
    box.y < f.y &&
    box.y + box.h > f.y - f.def.height
  );
}

// Check one attacker's active frames against the defender WITHOUT applying
// damage: both directions are checked on the state at the start of the tick
// first, so two attacks landing on the same frame trade instead of the
// first one erasing the second by putting its attacker into hitstun.
export function checkMeleeHit(attacker, defender) {
  if (!isAttackActive(attacker) || attacker.hasHit) return null;
  // A special is a fireball, not a melee swing: its damage comes only from
  // the projectile, so a point-blank special never deals double damage.
  if (attacker.move === 'special') return null;
  if (defender.state === 'ko') return null;
  const box = attackHitbox(attacker);
  if (!hitboxHitsBody(box, defender)) return null;
  attacker.hasHit = true;
  const move = MOVES[attacker.move];
  return {
    damage: moveDamage(attacker, attacker.move),
    blocked: isBlocking(defender),
    hitstop: move.hitstop,
    knockback: move.knockback,
    meterGain: move.meterGain,
    sparkX: defender.x + defender.facing * (defender.def.width / 2),
    sparkY: defender.y - defender.def.height * 0.62,
  };
}

// Apply a hit checkMeleeHit already confirmed: damage, sparks, meter.
export function applyMeleeHit(attacker, defender, hit, fx) {
  takeHit(defender, hit.damage, hit.knockback, hit.blocked);
  attacker.meter = Math.min(MAX_METER, attacker.meter + hit.meterGain);
  fx.spawnSparks(hit.sparkX, hit.sparkY, hit.blocked ? '#9fd8ff' : '#ffd23f', hit.blocked ? 8 : 22);
  fx.spawnDamageNumber(hit.sparkX, hit.sparkY - 30, hit.blocked ? 'BLOCK -1' : `-${hit.damage}`, hit.blocked ? '#9fd8ff' : '#ffffff');
  return {
    type: hit.blocked ? 'block' : 'hit',
    damage: hit.damage,
    hitstop: hit.hitstop,
    attacker,
    defender,
  };
}

export function createProjectile(owner, fx) {
  const m = MOVES.special;
  const startX = owner.x + owner.facing * (owner.def.width / 2 + 14);
  return {
    x: startX,
    y: owner.y - owner.def.height * 0.6,
    vx: owner.facing * m.projectileSpeed,
    owner,
    damage: moveDamage(owner, 'special'),
    life: 120,
    radius: 16,
  };
}

export function updateProjectiles(projectiles, fighters, fx) {
  const events = [];
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    p.x += p.vx;
    p.life -= 1;
    fx.spawnTrail(p.x, p.y);
    let consumed = p.life <= 0 || p.x < ARENA.LEFT_WALL || p.x > ARENA.RIGHT_WALL;
    if (!consumed) {
      for (const f of fighters) {
        if (f === p.owner || f.state === 'ko') continue;
        const half = f.def.width / 2;
        if (
          Math.abs(p.x - f.x) < half + p.radius &&
          p.y > f.y - f.def.height &&
          p.y < f.y
        ) {
          const blocked = isBlocking(f);
          takeHit(f, p.damage, 7, blocked);
          fx.spawnSparks(p.x, p.y, blocked ? '#9fd8ff' : '#ff7a1a', blocked ? 6 : 16);
          fx.spawnDamageNumber(p.x, p.y - 30, blocked ? 'BLOCK -1' : `-${p.damage}`, blocked ? '#9fd8ff' : '#ffffff');
          events.push({ type: blocked ? 'block' : 'hit', damage: p.damage, hitstop: 8, attacker: p.owner, defender: f });
          consumed = true;
          break;
        }
      }
    }
    if (consumed) projectiles.splice(i, 1);
  }
  return events;
}
