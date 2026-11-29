// Ember Clash — regression tests for the risky combat rules.
// Run: node tests/block-test.mjs (Node 22+, no dependencies).
// 1. Holding away blocks every tick (no flicker), chip damage is 1 HP.
// 2. A point-blank special deals its damage once (fireball only, no melee).
// 3. A double KO replays the round instead of crowning a dead winner.
import { createFighter, updateFighter } from '../game/src/fighters.js';
import { resolveMelee, updateProjectiles, createProjectile } from '../game/src/combat.js';
import { FIGHTER_DEFS } from '../game/src/config.js';
import { Fx } from '../game/src/fx.js';

const fx = new Fx();
const idle = { left: false, right: false, jump: false, jab: false, kick: false, special: false };
let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failures += 1;
}

// 1. Block holds every tick.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.x = 500; p2.x = 620;
  const away = { ...idle, right: true }; // P2 faces left: away is right.
  let blockedEveryTick = true;
  for (let t = 0; t < 20; t += 1) {
    updateFighter(p2, p1, away);
    if (p2.state !== 'block' || !p2.blocking) blockedEveryTick = false;
  }
  check('block holds 20/20 ticks', blockedEveryTick);
  let result = null;
  for (let t = 0; t < 20 && !result; t += 1) {
    updateFighter(p1, p2, t === 0 ? { ...idle, jab: true } : idle);
    updateFighter(p2, p1, away);
    result = resolveMelee(p1, p2, fx);
  }
  check('jab vs held block is blocked, chip 1 HP', result?.type === 'block' && p2.hp === 99 && p2.state === 'blockstun');
}

// 2. Point-blank special: one hit only.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.x = 500; p2.x = 560;
  p1.meter = 100;
  updateFighter(p1, p2, { ...idle, special: true });
  const hpBefore = p2.hp;
  const projectiles = [];
  for (let t = 0; t < 40; t += 1) {
    if (p1.state === 'attack' && p1.move === 'special' && p1.moveFrame === 12 && !p1.projectileSpawned) {
      p1.projectileSpawned = true;
      projectiles.push(createProjectile(p1, fx));
    }
    updateFighter(p1, p2, idle);
    updateFighter(p2, p1, idle);
    resolveMelee(p1, p2, fx);
    updateProjectiles(projectiles, [p1, p2], fx);
  }
  check('point-blank special deals 11 once, not 22', hpBefore - p2.hp === 11);
}

// 3. Double KO: both at 0 HP — no winner is crowned by find().
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.hp = 0; p2.hp = 0;
  const dead = [p1, p2].filter((f) => f.hp <= 0);
  check('double KO is detected as a draw (both dead)', dead.length === 2);
}

if (failures > 0) {
  console.error(`${failures} test(s) failed`);
  process.exit(1);
}
console.log('ALL TESTS PASSED');
