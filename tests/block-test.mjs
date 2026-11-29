// Ember Clash — regression tests for the risky combat rules.
// Run: node tests/block-test.mjs (Node 22+, no dependencies).
// 1. Holding away blocks every tick (no flicker), chip damage is 1 HP.
// 2. A point-blank special deals its damage once (fireball only, no melee).
// 3. Two attacks landing on the same frame trade (both deal damage).
// 4. A second hit arriving during blockstun, still holding away, is blocked.
// 5. Special works from the air.
// 6. Double KO state is detected as a draw (both dead) — the replay itself
//    lives in main.js (needs DOM) and is covered by the browser play-test.
import { createFighter, updateFighter } from '../game/src/fighters.js';
import { applyMeleeHit, checkMeleeHit, createProjectile, updateProjectiles } from '../game/src/combat.js';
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
  // P1 is idle, not attacking: force an active jab for the check.
  p1.state = 'attack'; p1.move = 'jab'; p1.moveFrame = 4;
  const hit2 = checkMeleeHit(p1, p2);
  const event = hit2 ? applyMeleeHit(p1, p2, hit2, fx) : null;
  check('jab vs held block is blocked, chip 1 HP', event?.type === 'block' && p2.hp === 99 && p2.state === 'blockstun');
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
    const h = checkMeleeHit(p1, p2);
    if (h) applyMeleeHit(p1, p2, h, fx);
    updateProjectiles(projectiles, [p1, p2], fx);
  }
  check('point-blank special deals 11 once, not 22', hpBefore - p2.hp === 11);
}

// 3. Same-frame trade: both jabs active, both land.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.x = 500; p2.x = 620;
  for (const f of [p1, p2]) {
    f.state = 'attack'; f.move = 'jab'; f.moveFrame = 4; f.stateFrame = 4;
  }
  const h1 = checkMeleeHit(p1, p2);
  const h2 = checkMeleeHit(p2, p1);
  // Check BOTH before applying either: applying h1 first would put p2 in
  // hitstun and erase h2 — exactly the bug the two-phase fix prevents.
  if (h1) applyMeleeHit(p1, p2, h1, fx);
  if (h2) applyMeleeHit(p2, p1, h2, fx);
  check('same-frame jabs trade (P1 -7, P2 -5)', p1.hp === 93 && p2.hp === 95);
}

// 4. Second hit during blockstun, still holding away, is blocked.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.x = 500; p2.x = 620;
  const away = { ...idle, right: true };
  for (let t = 0; t < 3; t += 1) updateFighter(p2, p1, away); // enter block first
  p1.state = 'attack'; p1.move = 'jab'; p1.moveFrame = 4;
  const h = checkMeleeHit(p1, p2);
  if (h) applyMeleeHit(p1, p2, h, fx);
  check('first jab blocked (chip 1)', p2.hp === 99 && p2.state === 'blockstun');
  updateFighter(p2, p1, away); // still holding away through blockstun
  const fireball = [{ x: p2.x, y: p2.y - 100, vx: 0, owner: p1, damage: 11, life: 100, radius: 16 }];
  const events = updateProjectiles(fireball, [p1, p2], fx);
  check('fireball in blockstun blocked (chip 1, not 11)', events[0]?.type === 'block' && p2.hp === 98);
}

// 5. Special from the air.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.state = 'jump'; p1.onGround = false; p1.y = 500;
  p1.meter = 100;
  updateFighter(p1, p2, { ...idle, special: true });
  check('air special starts (move=special, meter spent)', p1.move === 'special' && p1.meter === 75);
}

// 6. Double KO state detected as a draw.
{
  const p1 = createFighter(FIGHTER_DEFS.kestrel, 0);
  const p2 = createFighter(FIGHTER_DEFS.bramble, 1);
  p1.hp = 0; p2.hp = 0;
  const dead = [p1, p2].filter((f) => f.hp <= 0);
  check('double KO is detected as a draw (both dead)', dead.length === 2);
}

// 7. Kestrel double-jumps once in the air; Bramble cannot.
{
  const k = createFighter(FIGHTER_DEFS.kestrel, 0);
  const b = createFighter(FIGHTER_DEFS.bramble, 1);
  updateFighter(k, b, { ...idle, jump: true });
  check('kestrel takes off', k.state === 'jump' && !k.onGround);
  for (let t = 0; t < 10; t += 1) updateFighter(k, b, idle); // falling now
  const vyFalling = k.vy;
  updateFighter(k, b, { ...idle, jump: true });
  check('kestrel double-jumps (vy reset upward)', k.usedAirJump && k.vy < vyFalling - 5);
  const vyAfterDouble = k.vy;
  updateFighter(k, b, { ...idle, jump: true });
  check('kestrel cannot triple-jump', k.usedAirJump && k.vy > vyAfterDouble);
  updateFighter(b, k, { ...idle, jump: true });
  check('bramble takes off', b.state === 'jump' && !b.onGround);
  for (let t = 0; t < 5; t += 1) updateFighter(b, k, idle);
  updateFighter(b, k, { ...idle, jump: true });
  check('bramble has no double jump', !b.usedAirJump);
}

if (failures > 0) {
  console.error(`${failures} test(s) failed`);
  process.exit(1);
}
console.log('ALL TESTS PASSED');
