// Ember Clash — fighter state: one object per combatant, plus the moves that
// change it. No drawing here, no input here: pure state transitions.
import { ARENA, GRAVITY, MAX_HEALTH, MAX_METER, MOVES, SPECIAL_METER_COST, WALK_FRICTION } from './config.js';

export function createFighter(def, side) {
  const startX = side === 0 ? ARENA.WIDTH * 0.32 : ARENA.WIDTH * 0.68;
  return {
    def,
    side,
    x: startX,
    y: ARENA.GROUND_Y,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: MAX_HEALTH,
    meter: 0,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | attack | block | hitstun | blockstun | ko | win
    stateFrame: 0,
    move: null, // 'jab' | 'kick' | 'special'
    moveFrame: 0,
    hasHit: false,
    blocking: false,
    onGround: true,
    usedAirJump: false,
    specialCooldown: 0,
    flash: 0, // white hit-flash frames left
  };
}

export function resetFighterForRound(f) {
  f.hp = MAX_HEALTH;
  f.meter = 0;
  f.x = f.side === 0 ? ARENA.WIDTH * 0.32 : ARENA.WIDTH * 0.68;
  f.y = ARENA.GROUND_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = f.side === 0 ? 1 : -1;
  f.state = 'idle';
  f.stateFrame = 0;
  f.move = null;
  f.moveFrame = 0;
  f.hasHit = false;
  f.blocking = false;
  f.onGround = true;
  f.usedAirJump = false;
  f.specialCooldown = 0;
  f.flash = 0;
}

export function moveDamage(f, moveName) {
  if (moveName === 'jab') return f.def.jabDamage;
  if (moveName === 'kick') return f.def.kickDamage;
  return f.def.specialDamage;
}

export function canAct(f) {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'jump';
}

// A fighter counts as blocking while holding away in 'block', or still
// holding away through 'blockstun': a second hit arriving mid-stun is
// blocked too, for chip damage, instead of landing full.
export function isBlocking(f) {
  return f.blocking && (f.state === 'block' || f.state === 'blockstun');
}

export function startAttack(f, moveName) {
  if (!canAct(f)) return false;
  if (moveName === 'special') {
    if (f.specialCooldown > 0 || f.meter < SPECIAL_METER_COST) return false;
    f.meter -= SPECIAL_METER_COST;
    f.specialCooldown = MOVES.special.cooldownFrames;
  }
  f.move = moveName;
  f.moveFrame = 0;
  f.state = 'attack';
  f.stateFrame = 0;
  f.hasHit = false;
  return true;
}

export function isAttackActive(f) {
  if (f.state !== 'attack' || !f.move) return false;
  const m = MOVES[f.move];
  return f.moveFrame >= m.startup && f.moveFrame < m.startup + m.active;
}

export function takeHit(f, damage, knockback, blocked) {
  if (blocked) {
    f.hp = Math.max(1, f.hp - 1); // chip damage only, never kills
    f.state = 'blockstun';
    f.stateFrame = 0;
    f.vx = knockback * 0.6 * f.facing * -1;
  } else {
    f.hp = Math.max(0, f.hp - damage);
    f.flash = 5;
    if (f.hp <= 0) {
      f.state = 'ko';
      f.stateFrame = 0;
      f.vx = knockback * f.facing * -1;
    } else {
      f.state = 'hitstun';
      f.stateFrame = 0;
      f.vx = knockback * f.facing * -1;
    }
  }
}

// One 60fps tick of movement + state timers. `input` is {left,right,jump,jab,kick,special,block}.
export function updateFighter(f, foe, input) {
  f.stateFrame += 1;
  if (f.flash > 0) f.flash -= 1;
  if (f.specialCooldown > 0) f.specialCooldown -= 1;

  // Face the opponent whenever free.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'jump') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  const holdingAway = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);
  // A fighter already blocking stays blocking while still holding away:
  // canAct() alone excludes the 'block' state, which used to flicker the
  // guard off every other frame and let hits through at random phases.
  // 'blockstun' counts too, so a chained second hit is still blocked.
  f.blocking = f.onGround && holdingAway && (canAct(f) || f.state === 'block' || f.state === 'blockstun');

  switch (f.state) {
    case 'idle':
    case 'walk': {
      if (f.blocking) {
        f.state = 'block';
        f.stateFrame = 0;
        f.vx = 0;
      } else if (input.jump && f.onGround) {
        f.vy = f.def.jumpVelocity;
        f.onGround = false;
        f.state = 'jump';
        f.stateFrame = 0;
      } else if (input.jab) {
        startAttack(f, 'jab');
      } else if (input.kick) {
        startAttack(f, 'kick');
      } else if (input.special) {
        startAttack(f, 'special');
      } else if (input.left || input.right) {
        const dir = input.left ? -1 : 1;
        f.vx = dir * f.def.speed;
        f.state = 'walk';
      } else {
        f.vx = 0;
        f.state = 'idle';
      }
      break;
    }
    case 'jump': {
      if (input.left) f.vx = -f.def.speed * 0.9;
      else if (input.right) f.vx = f.def.speed * 0.9;
      // Kestrel's double jump: one extra hop in the air, then it is spent
      // until the fighter lands again.
      if (input.jump && f.def.doubleJump && !f.usedAirJump) {
        f.vy = f.def.jumpVelocity * 0.9;
        f.usedAirJump = true;
      }
      if (input.jab) startAttack(f, 'jab');
      else if (input.kick) startAttack(f, 'kick');
      else if (input.special) startAttack(f, 'special');
      break;
    }
    case 'block': {
      f.vx = 0;
      if (!f.blocking) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'attack': {
      const m = MOVES[f.move];
      f.moveFrame += 1;
      if (f.moveFrame >= m.startup + m.active + m.recovery) {
        f.move = null;
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateFrame = 0;
      }
      break;
    }
    case 'hitstun': {
      if (f.stateFrame >= 12) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'blockstun': {
      if (f.stateFrame >= 8) {
        f.state = 'idle';
        f.stateFrame = 0;
      }
      break;
    }
    case 'ko':
    case 'win':
      break;
    default:
      break;
  }

  // Physics.
  f.vy += GRAVITY;
  f.x += f.vx;
  f.y += f.vy;
  if (f.onGround) f.vx *= WALK_FRICTION;
  if (f.y >= ARENA.GROUND_Y) {
    f.y = ARENA.GROUND_Y;
    f.vy = 0;
    f.usedAirJump = false;
    if (!f.onGround && f.state === 'jump') {
      f.state = 'idle';
      f.stateFrame = 0;
    }
    f.onGround = true;
  }
  const half = f.def.width / 2;
  if (f.x < ARENA.LEFT_WALL + half) f.x = ARENA.LEFT_WALL + half;
  if (f.x > ARENA.RIGHT_WALL - half) f.x = ARENA.RIGHT_WALL - half;
}

// Push overlapping fighters apart so bodies never sink into each other.
// Wall-aware: a fighter with no room on its side stays put and the other
// one takes the whole push, so nobody is shoved through a wall.
export function separateFighters(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap || !a.onGround || !b.onGround) return;
  const left = gap >= 0 ? a : b;
  const right = gap >= 0 ? b : a;
  const overlap = minGap - Math.abs(gap);
  const leftRoom = left.x - (ARENA.LEFT_WALL + left.def.width / 2);
  const rightRoom = ARENA.RIGHT_WALL - right.def.width / 2 - right.x;
  let pushLeft = overlap / 2;
  let pushRight = overlap / 2;
  if (pushLeft > leftRoom) {
    pushRight += pushLeft - leftRoom;
    pushLeft = Math.max(0, leftRoom);
  }
  if (pushRight > rightRoom) {
    pushLeft += pushRight - rightRoom;
    pushRight = Math.max(0, rightRoom);
  }
  left.x -= pushLeft;
  right.x += pushRight;
}
