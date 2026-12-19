// Keyboard and mouse flight controls. Keys held give pitch/roll/throttle;
// holding the mouse button and moving it steers toward the cursor offset,
// and the wheel trims the throttle — the game is fully flyable either way.

export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouseSteer = { active: false, x: 0, y: 0 };
    this.onAction = onAction;
    this.flapQueued = false;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(key);
      if (key === 'f') this.flapQueued = true;
      if (key === 'p' || key === 'escape') onAction('pause');
      if (key === 'r') onAction('restart');
      if (key === 'h') onAction('help');
      if (key === 'm') onAction('mute');
      if (key === 'enter') onAction('confirm');
      if (key === '1' || key === '2' || key === '3') onAction(`route-${key}`);
      if (key === 'c') onAction('camera');
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (event) => {
      this.mouseSteer.active = true;
      this.updateMouse(event, canvas);
      onAction('pointer');
    });
    window.addEventListener('pointerup', () => { this.mouseSteer.active = false; });
    canvas.addEventListener('pointermove', (event) => {
      if (this.mouseSteer.active) this.updateMouse(event, canvas);
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheelThrottle = (this.wheelThrottle || 0)
        + (event.deltaY < 0 ? 0.09 : -0.09);
    }, { passive: false });
  }

  updateMouse(event, canvas) {
    const rect = canvas.getBoundingClientRect();
    this.mouseSteer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseSteer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }

  /** Current control deflections for one simulation step. */
  sample() {
    const k = this.keys;
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (k.has('w') || k.has('arrowup')) pitch += 1;
    if (k.has('s') || k.has('arrowdown')) pitch -= 1;
    if (k.has('a') || k.has('arrowleft')) roll -= 1;
    if (k.has('d') || k.has('arrowright')) roll += 1;
    if (k.has('shift')) throttleDelta += 0.55;
    if (k.has('control')) throttleDelta -= 0.55;
    if (k.has('=') || k.has('+')) throttleDelta += 0.55;
    if (k.has('-') || k.has('_')) throttleDelta -= 0.55;
    if (this.mouseSteer.active) {
      roll += clamp(this.mouseSteer.x * 1.5, -1, 1);
      pitch += clamp(-this.mouseSteer.y * 1.5, -1, 1);
    }
    if (this.wheelThrottle) {
      throttleDelta += this.wheelThrottle * 4;
      this.wheelThrottle = 0;
    }
    const flapToggle = this.flapQueued;
    this.flapQueued = false;
    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      throttleDelta,
      brake: k.has(' ') || k.has('b'),
      flapToggle,
    };
  }
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export const CONTROLS = [
  ['W / S or ↑ / ↓', 'Pitch — climb and descend'],
  ['A / D or ← / →', 'Bank and turn'],
  ['Shift / Ctrl or + / −', 'Throttle up / down'],
  ['Mouse hold + move', 'Steer toward the cursor'],
  ['Mouse wheel', 'Trim throttle'],
  ['F', 'Flaps: up → take-off → landing'],
  ['Space / B', 'Wheel brake on the ground'],
  ['C', 'Camera: chase / high chase'],
  ['P or Esc', 'Pause'],
  ['R', 'Restart route'],
  ['H', 'Help'],
  ['M', 'Mute sound'],
  ['1 · 2 · 3', 'Choose route on the title screen'],
];
