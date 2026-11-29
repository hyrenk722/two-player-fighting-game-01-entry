// Ember Clash — a simple CPU opponent for player two: approaches, pokes at
// range, blocks when the rival winds up, fires the fireball when it can.
// Deliberately readable, not optimal: a human should learn its habits.
import { SPECIAL_METER_COST } from './config.js';

export function cpuInput(self, foe, frame) {
  const out = { left: false, right: false, jump: false, jab: false, kick: false, special: false };
  const dist = Math.abs(foe.x - self.x);
  const toward = foe.x > self.x ? 'right' : 'left';
  const away = toward === 'right' ? 'left' : 'right';
  const foeAttacking = foe.state === 'attack' && foe.moveFrame < 10;

  // Block a telegraphed attack sometimes.
  if (foeAttacking && dist < 200 && frame % 3 !== 0) {
    out[away] = true;
    return out;
  }

  // Back off and recharge when hurt.
  if (self.hp < 30 && dist < 120 && frame % 5 === 0) {
    out[away] = true;
    return out;
  }

  // Fireball from mid range when the meter allows.
  if (dist > 260 && dist < 520 && self.meter >= SPECIAL_METER_COST && self.specialCooldown <= 0 && frame % 7 === 0) {
    out.special = true;
    return out;
  }

  if (dist > 130) {
    out[toward] = true;
    // Hop in occasionally.
    if (frame % 173 === 0) out.jump = true;
  } else if (dist > 95) {
    out[toward] = true;
    if (frame % 4 === 0) out.kick = true;
  } else if (frame % 3 === 0) {
    // In range: mix jab and kick, never the same twice in a row.
    if (frame % 6 < 3) out.jab = true;
    else out.kick = true;
  }
  return out;
}
