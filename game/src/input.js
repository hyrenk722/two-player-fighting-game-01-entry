// Ember Clash — keyboard + mouse input. Tracks held keys and one-frame
// presses so the fight reads inputs the frame they happen.
export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.held.delete(e.code);
    };
    // Losing focus (Alt-Tab) swallows keyup: clear held keys so no fighter
    // keeps walking or blocking on its own after the player comes back.
    this.onBlur = () => {
      this.held.clear();
      this.pressed.clear();
    };
    this.onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.clicks.push({
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      });
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('click', this.onClick);
  }

  isHeld(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Call once per frame after the game reads inputs.
  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
  }

  // P1: WASD + F/G/H. Facing-aware: left/right are screen directions.
  playerOne() {
    return {
      left: this.isHeld('KeyA'),
      right: this.isHeld('KeyD'),
      jump: this.wasPressed('KeyW'),
      jab: this.wasPressed('KeyF'),
      kick: this.wasPressed('KeyG'),
      special: this.wasPressed('KeyH'),
    };
  }

  // P2: arrows + numpad 1/2/3 (comma/period/slash as a fallback row).
  playerTwo() {
    return {
      left: this.isHeld('ArrowLeft'),
      right: this.isHeld('ArrowRight'),
      jump: this.wasPressed('ArrowUp'),
      jab: this.wasPressed('Numpad1') || this.wasPressed('Comma'),
      kick: this.wasPressed('Numpad2') || this.wasPressed('Period'),
      special: this.wasPressed('Numpad3') || this.wasPressed('Slash'),
    };
  }

  startPressed() {
    return this.wasPressed('Enter') || this.wasPressed('Space');
  }

  rematchPressed() {
    return this.wasPressed('KeyR');
  }

  cpuTogglePressed() {
    return this.wasPressed('KeyC');
  }
}
