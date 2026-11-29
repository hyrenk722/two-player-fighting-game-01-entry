// Ember Clash — game orchestration: menu, rounds, timer, hit-stop, KO,
// screenshots staging. Owns the loop; fighters.js owns bodies, combat.js
// owns hits, render.js owns pixels.
import { ARENA, FIGHTER_DEFS, MOVES, ROUNDS_TO_WIN, ROUND_TIME_SECONDS } from './config.js';
import { createFighter, resetFighterForRound, separateFighters, updateFighter } from './fighters.js';
import { applyMeleeHit, checkMeleeHit, createProjectile, updateProjectiles } from './combat.js';
import { Fx } from './fx.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { cpuInput } from './ai.js';
import {
  drawBanner, drawFighter, drawHud, drawMatchEnd, drawMenu,
  drawProjectile, drawStage,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sfx = new Sfx();
const fx = new Fx();

const game = {
  screen: 'menu', // menu | intro | fight | roundEnd | matchEnd
  fighters: [createFighter(FIGHTER_DEFS.kestrel, 0), createFighter(FIGHTER_DEFS.bramble, 1)],
  projectiles: [],
  roundNumber: 1,
  timer: ROUND_TIME_SECONDS,
  screenFrame: 0,
  hitstop: 0,
  shake: 0,
  pendingKo: null,
  pendingDraw: false,
  cpuMode: false,
  winner: null,
  roundWinner: null,
  frozen: false, // scene staging: render one frozen frame for screenshots
  time: 0,
};

function setStatus(text) {
  const el = document.getElementById('status');
  if (el) el.textContent = text;
}

function startMatch() {
  game.fighters[0].roundsWon = 0;
  game.fighters[1].roundsWon = 0;
  game.roundNumber = 1;
  game.winner = null;
  game.pendingKo = null;
  game.pendingDraw = false;
  startRound();
}

function startRound() {
  for (const f of game.fighters) resetFighterForRound(f);
  game.projectiles = [];
  game.timer = ROUND_TIME_SECONDS;
  game.screen = 'intro';
  game.screenFrame = 0;
  game.hitstop = 0;
  setStatus(`Round ${game.roundNumber}: Kestrel versus Bramble.`);
}

function endRound(winner, loser, byTimeout) {
  winner.roundsWon += 1;
  game.roundWinner = winner;
  game.screen = 'roundEnd';
  game.screenFrame = 0;
  if (loser.state !== 'ko') {
    loser.state = 'ko';
    loser.stateFrame = 0;
  }
  winner.state = 'win';
  winner.stateFrame = 0;
  sfx.ko();
  fx.spawnSparks(loser.x, loser.y - 80, '#ffd23f', 24);
  setStatus(`${winner.def.name} wins round ${game.roundNumber}.`);
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    game.winner = winner;
    setStatus(`${winner.def.name} wins the match. Press R for a rematch.`);
  }
}

function tickFight() {
  const [p1, p2] = game.fighters;

  if (game.hitstop > 0) {
    game.hitstop -= 1;
    return;
  }
  if (game.pendingKo) {
    // The killing blow's hit-stop has played out: now end the round.
    const pk = game.pendingKo;
    game.pendingKo = null;
    endRound(pk.winner, pk.loser, false);
    return;
  }
  if (game.pendingDraw) {
    // A double KO's hit-stop has played out: replay the round now.
    game.pendingDraw = false;
    startRound();
    return;
  }

  game.timer -= 1 / 60;
  if (game.timer <= 0) {
    game.timer = 0;
    if (p1.hp === p2.hp) {
      // A drawn round is replayed, not awarded.
      startRound();
      return;
    }
    const winner = p1.hp > p2.hp ? p1 : p2;
    endRound(winner, winner === p1 ? p2 : p1, true);
    return;
  }

  const in1 = input.playerOne();
  const in2 = game.cpuMode ? cpuInput(p2, p1, game.screenFrame) : input.playerTwo();

  // Fireball spawns the frame its startup ends.
  for (const f of [p1, p2]) {
    if (f.state === 'attack' && f.move === 'special' && f.moveFrame === MOVES.special.startup && !f.projectileSpawned) {
      f.projectileSpawned = true;
      game.projectiles.push(createProjectile(f, fx));
      sfx.special();
    }
    if (f.state !== 'attack' || f.move !== 'special') f.projectileSpawned = false;
  }

  const before = game.fighters.map((f) => ({ state: f.state, onGround: f.onGround }));
  updateFighter(p1, p2, in1);
  updateFighter(p2, p1, in2);
  separateFighters(p1, p2);
  // separateFighters can push a fighter through a wall for a frame: clamp back.
  for (const f of game.fighters) {
    const half = f.def.width / 2;
    if (f.x < ARENA.LEFT_WALL + half) f.x = ARENA.LEFT_WALL + half;
    if (f.x > ARENA.RIGHT_WALL - half) f.x = ARENA.RIGHT_WALL - half;
  }

  // Takeoff sound + landing dust, from the state change itself.
  game.fighters.forEach((f, i) => {
    // Only a real takeoff (idle/walk -> jump) plays the jump sound: an air
    // attack ending also returns to 'jump', and that is not a takeoff.
    if ((before[i].state === 'idle' || before[i].state === 'walk') && f.state === 'jump') sfx.jump();
    if (!before[i].onGround && f.onGround) fx.spawnDust(f.x, f.y);
  });

  const events = [];
  // Two-phase melee: check both directions on the state at the start of the
  // tick, then apply both. Two attacks landing on the same frame trade.
  const hit1 = checkMeleeHit(p1, p2);
  const hit2 = checkMeleeHit(p2, p1);
  if (hit1) events.push(applyMeleeHit(p1, p2, hit1, fx));
  if (hit2) events.push(applyMeleeHit(p2, p1, hit2, fx));
  events.push(...updateProjectiles(game.projectiles, game.fighters, fx));

  for (const e of events) {
    game.hitstop = Math.max(game.hitstop, e.hitstop);
    game.shake = e.type === 'hit' ? 6 : 3;
    if (e.type === 'hit') sfx.hit();
    else sfx.block();
  }

  // Dust when a fighter lands.
  // (Landing dust + takeoff sound are handled right after updateFighter above.)

  const dead = game.fighters.filter((f) => f.hp <= 0);
  if (dead.length === 2) {
    // Double KO: nobody takes the round, replay it like a drawn timeout —
    // after the killing blows' hit-stop, like a single KO.
    if (game.hitstop > 0) {
      game.pendingDraw = true;
      return;
    }
    startRound();
    return;
  }
  const loser = dead[0];
  if (loser) {
    const winner = loser === p1 ? p2 : p1;
    if (game.hitstop > 0) {
      // Let the killing blow's hit-stop play before the round ends.
      game.pendingKo = { winner, loser };
      return;
    }
    endRound(winner, loser, false);
  }
}

function tick() {
  game.time += 1;
  game.screenFrame += 1;
  if (game.shake > 0) game.shake -= 1;

  if (game.frozen) {
    input.endFrame();
    return;
  }

  // Keys pressed during hit-stop are kept, not swallowed: hit-stop freezes
  // the fight for a few frames, and a jab pressed inside it must still come
  // out when the freeze lifts instead of vanishing with endFrame().
  const inHitstop = game.screen === 'fight' && game.hitstop > 0;

  switch (game.screen) {
    case 'menu': {
      if (input.cpuTogglePressed()) {
        game.cpuMode = !game.cpuMode;
        sfx.ensure();
        sfx.select();
      }
      if (input.startPressed() || clickedStartButton()) {
        sfx.ensure();
        sfx.select();
        startMatch();
      }
      break;
    }
    case 'intro': {
      if (game.screenFrame === 1) sfx.round();
      if (game.screenFrame >= 100) game.screen = 'fight';
      break;
    }
    case 'fight': {
      tickFight();
      break;
    }
    case 'roundEnd': {
      if (game.screenFrame >= 150) {
        if (game.winner) game.screen = 'matchEnd';
        else {
          game.roundNumber += 1;
          startRound();
        }
      }
      break;
    }
    case 'matchEnd': {
      if (input.rematchPressed() || input.clicks.length > 0) {
        sfx.select();
        startMatch();
      }
      break;
    }
    default:
      break;
  }
  fx.update();
  if (!inHitstop) input.endFrame();
}

function clickedStartButton() {
  for (const c of input.clicks) {
    if (c.x >= 470 && c.x <= 810 && c.y >= 526 && c.y <= 594) return true;
  }
  return false;
}

function render() {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawStage(ctx, game.time * 16);
  for (const p of game.projectiles) drawProjectile(ctx, p, game.time * 16);
  for (const f of game.fighters) drawFighter(ctx, f, game.time * 16);
  fx.draw(ctx);

  switch (game.screen) {
    case 'menu':
      drawMenu(ctx, game.cpuMode, game.time * 16);
      break;
    case 'intro':
      drawHud(ctx, game.fighters, game.timer, game.roundNumber);
      drawBanner(ctx, game.screenFrame < 60 ? `ROUND ${game.roundNumber}` : 'FIGHT!');
      break;
    case 'fight':
      drawHud(ctx, game.fighters, game.timer, game.roundNumber);
      break;
    case 'roundEnd':
      drawHud(ctx, game.fighters, game.timer, game.roundNumber);
      drawBanner(ctx, 'K.O.', `${game.roundWinner.def.name} WINS THE ROUND`);
      break;
    case 'matchEnd':
      drawHud(ctx, game.fighters, game.timer, game.roundNumber);
      drawMatchEnd(ctx, game.winner, game.time * 16);
      break;
    default:
      break;
  }
  ctx.restore();
}

// --- Screenshot staging -----------------------------------------------------
// ?scene=cover|hit|special|ko arranges a real game state and freezes it, so a
// screenshot is a true render of the game's own code in a chosen moment.

function stageScene(name) {
  startMatch();
  const [p1, p2] = game.fighters;
  game.screen = 'fight';
  game.screenFrame = 0;
  if (name === 'cover') {
    p1.x = 520; p2.x = 780;
    p1.hp = 72; p2.hp = 68;
    p1.meter = 40; p2.meter = 55;
    game.timer = 47;
    p2.state = 'attack'; p2.move = 'kick'; p2.moveFrame = 9; p2.stateFrame = 9;
    fx.spawnDust(520, ARENA.GROUND_Y);
  } else if (name === 'hit') {
    p1.x = 540; p2.x = 690;
    p1.hp = 88; p2.hp = 61;
    p1.meter = 30; p2.meter = 20;
    game.timer = 38;
    p1.state = 'attack'; p1.move = 'kick'; p1.moveFrame = 9; p1.stateFrame = 9;
    p2.state = 'hitstun'; p2.stateFrame = 2; p2.flash = 5;
    fx.spawnSparks(660, p2.y - 110, '#ffd23f', 16);
    fx.spawnDamageNumber(660, p2.y - 150, '-8', '#ffffff');
    // Spread the sparks now: the frozen scene never ticks fx.update().
    for (let i = 0; i < 6; i += 1) fx.update();
  } else if (name === 'special') {
    p1.x = 420; p2.x = 820;
    p1.hp = 80; p2.hp = 100;
    p1.meter = 30; p2.meter = 60;
    game.timer = 52;
    p1.state = 'attack'; p1.move = 'special'; p1.moveFrame = 20; p1.stateFrame = 20;
    p2.state = 'block'; p2.stateFrame = 4; p2.blocking = true;
    game.projectiles.push({ x: 640, y: p1.y - 105, vx: 8, owner: p1, damage: 11, life: 100, radius: 16 });
  } else if (name === 'ko') {
    p1.x = 560; p2.x = 760;
    p1.hp = 46; p2.hp = 0;
    p1.meter = 70; p2.meter = 10;
    p1.roundsWon = 2; p2.roundsWon = 0;
    game.roundNumber = 2;
    game.timer = 21;
    p2.state = 'ko'; p2.stateFrame = 30;
    p1.state = 'win'; p1.stateFrame = 30;
    game.winner = p1;
    game.roundWinner = p1;
    game.screen = 'matchEnd';
    fx.spawnSparks(760, p2.y - 80, '#ffd23f', 20);
    for (let i = 0; i < 6; i += 1) fx.update();
  }
  game.frozen = true;
}

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
const KNOWN_SCENES = ['cover', 'hit', 'special', 'ko'];
if (scene && KNOWN_SCENES.includes(scene)) stageScene(scene);

// Test hook for the maker's own play-tests: state only, no cheats in play.
window.__emberClash = {
  game,
  startMatch,
  stageScene,
  version: 'ember-clash-1.0.0',
};

let last = 0;
let acc = 0;
function loop(now) {
  const dt = Math.min(100, now - last);
  last = now;
  acc += dt;
  while (acc >= 1000 / 60) {
    tick();
    acc -= 1000 / 60;
  }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame((now) => {
  last = now;
  requestAnimationFrame(loop);
});
