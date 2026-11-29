// Ember Clash — shared tuning: arena, fighters, moves.
// One place for every number the rest of the game reads, so balance
// changes never touch the logic files.
export const ARENA = {
  WIDTH: 1280,
  HEIGHT: 800,
  GROUND_Y: 700,
  LEFT_WALL: 70,
  RIGHT_WALL: 1210,
};

export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_METER_COST = 25;
export const SPECIAL_COOLDOWN_FRAMES = 180;

export const FIGHTER_DEFS = {
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'the Ember Hawk',
    color: '#e5484d',
    dark: '#7f1d1d',
    accent: '#ffb020',
    skin: '#f6c453',
    width: 80,
    height: 230,
    speed: 4.6,
    jumpVelocity: -16.5,
    doubleJump: true, // the hawk gets one extra jump in the air
    jabDamage: 5,
    kickDamage: 8,
    specialDamage: 11,
    blurb: 'Fast jabs, high jumps — a hawk that never stays still.',
  },
  bramble: {
    id: 'bramble',
    name: 'BRAMBLE',
    title: 'the Thorn Bulwark',
    color: '#3fae5a',
    dark: '#14532d',
    accent: '#a3e635',
    skin: '#d9a066',
    width: 124,
    height: 205,
    speed: 3.2,
    jumpVelocity: -14.5,
    doubleJump: false, // the bulwark trades air mobility for reach and damage
    jabDamage: 7,
    kickDamage: 12,
    specialDamage: 14,
    blurb: 'Slow, heavy, and impossible to push around.',
  },
};

// Frames are 60fps ticks. range is the reach in pixels from the attacker's chest.
export const MOVES = {
  jab: {
    startup: 4, active: 4, recovery: 9,
    range: 100, hitstop: 4, knockback: 3, meterGain: 8,
  },
  kick: {
    startup: 8, active: 5, recovery: 15,
    range: 150, hitstop: 6, knockback: 6, meterGain: 12,
  },
  special: {
    startup: 12, active: 2, recovery: 22,
    range: 60, hitstop: 8, knockback: 8, meterGain: 0,
    cooldownFrames: SPECIAL_COOLDOWN_FRAMES,
    projectileSpeed: 8,
  },
};

export const GRAVITY = 0.9;
export const WALK_FRICTION = 0.8;
