// Aurora Courier — game loop and screen flow. A polar mail run: take off
// from an island strip at dawn, dusk or under the aurora, thread the gold
// route rings in order, and land the mail gently before the fuel runs out.
import { Flight, PHASE } from './flight.js';
import {
  Camera, Particles, drawForest, drawRings, drawRunway, drawSky,
  drawTerrain, drawTowns,
} from './render3d.js';
import { drawAircraft } from './aircraft.js';
import { drawHud } from './hud.js';
import { SCREEN, drawHelp, drawPaused, drawResults, drawTitle } from './screens.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const cam = new Camera(1280, 720);
const flight = new Flight(1);
const particles = new Particles();
const sound = new Sound();

let screen = SCREEN.TITLE;
let selectedRoute = 1;
let cameraHigh = false;
let best = loadBest();
let lastTime = performance.now() / 1000;
let simTime = 0;
let trailTimer = 0;
let resultsAt = 0;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  screen = stageShot(shot, flight) === 'flying' ? SCREEN.FLYING : SCREEN.TITLE;
  selectedRoute = flight.routeIndex;
  simTime = 12.4;                 // fixed light and blink phase for the frame
}

function loadBest() {
  try {
    const raw = localStorage.getItem('aurora-courier-best');
    const parsed = raw ? JSON.parse(raw) : [];
    return [parsed[0] || 0, parsed[1] || 0, parsed[2] || 0];
  } catch {
    return [0, 0, 0];
  }
}

function saveBest() {
  try {
    localStorage.setItem('aurora-courier-best', JSON.stringify(best));
  } catch { /* private mode: best scores simply do not persist */ }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  cam.resize(canvas.width, canvas.height);
}
window.addEventListener('resize', resize);
resize();

function startRoute(index) {
  selectedRoute = index;
  flight.reset(index);
  particles.items.length = 0;
  screen = SCREEN.FLYING;
  sound.ensure();
  announce(`${flight.route.name}. ${flight.route.brief} `
    + 'Throttle up with Shift, pull back past 65 knots.');
}

function announce(text) {
  status.textContent = text;
}

const input = new Input(canvas, (action) => {
  sound.ensure();
  if (action.startsWith('route-')) {
    const index = Number(action.slice(6)) - 1;
    if (screen === SCREEN.TITLE || screen === SCREEN.RESULTS) {
      selectedRoute = index;
      flight.reset(index);
      if (screen === SCREEN.RESULTS) screen = SCREEN.TITLE;
    }
    return;
  }
  switch (action) {
    case 'confirm':
      if (screen === SCREEN.TITLE || screen === SCREEN.RESULTS) {
        startRoute(selectedRoute);
      }
      break;
    case 'pause':
      if (screen === SCREEN.FLYING) screen = SCREEN.PAUSED;
      else if (screen === SCREEN.PAUSED || screen === SCREEN.HELP) {
        screen = flight.phase === PHASE.PARKED && flight.elapsed === 0
          ? SCREEN.TITLE : SCREEN.FLYING;
      }
      break;
    case 'help':
      screen = screen === SCREEN.HELP ? SCREEN.FLYING : SCREEN.HELP;
      break;
    case 'restart':
      if (screen !== SCREEN.TITLE) startRoute(selectedRoute);
      break;
    case 'mute': {
      const muted = sound.toggleMute();
      flight.say(muted ? 'Sound off.' : 'Sound on.', 2);
      break;
    }
    case 'camera':
      cameraHigh = !cameraHigh;
      flight.say(cameraHigh ? 'High chase camera.' : 'Chase camera.', 2);
      break;
    default:
      break;
  }
});

function handleEvents() {
  for (const event of flight.events) {
    sound.event(event);
    if (event === 'ring' || event === 'ring-centre') {
      const ring = flight.route.rings[flight.ringIndex - 1];
      if (ring) {
        particles.burst(ring[0], ring[2], ring[1],
          event === 'ring-centre' ? '255,220,110' : '150,240,190',
          event === 'ring-centre' ? 70 : 44);
      }
      announce(flight.message);
    }
    if (event === 'landed' || event === 'crash') {
      resultsAt = simTime + 1.15;
      if (flight.score > best[flight.routeIndex]) {
        best[flight.routeIndex] = flight.score;
        saveBest();
      }
      announce(flight.phase === PHASE.LANDED
        ? `Mail delivered. Score ${flight.score}.`
        : flight.crashReason);
    }
    if (event === 'liftoff') announce('Airborne. Follow the gold ring.');
  }
}

function step(dt) {
  if (screen !== SCREEN.FLYING || shot) return;
  const controls = input.sample();
  // Fixed substeps keep the flight model stable at any frame rate.
  const steps = Math.max(1, Math.round(dt / (1 / 120)));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) {
    flight.step(sub, i === 0 ? controls : { ...controls, flapToggle: false });
    handleEvents();
  }
  particles.step(dt);
  trailTimer -= dt;
  if (!flight.groundRoll && flight.speed > 44 && trailTimer <= 0) {
    trailTimer = 0.045;
    const side = Math.random() > 0.5 ? 1 : -1;
    particles.trail(
      flight.x + Math.cos(flight.heading) * side * 13,
      flight.alt - 1,
      flight.z - Math.sin(flight.heading) * side * 13,
    );
  }
  sound.update(flight);
  sound.stallWarning(flight.stalled, simTime);
  if (resultsAt && simTime >= resultsAt
    && (flight.phase === PHASE.LANDED || flight.phase === PHASE.CRASHED
      || flight.phase === PHASE.DITCHED)) {
    screen = SCREEN.RESULTS;
    resultsAt = 0;
  }
  return controls;
}

let lastControls = { pitch: 0, roll: 0 };

function draw() {
  const skyName = flight.route.sky;
  cam.follow(flight, simTime);
  if (cameraHigh) {
    cam.y += 26;
    cam.cy = cam.height * 0.40;
  } else {
    cam.cy = cam.height * 0.46;
  }
  drawSky(ctx, cam, skyName, flight, simTime);
  drawTerrain(ctx, cam, flight, skyName, simTime);
  drawTowns(ctx, cam, flight, skyName, simTime);
  drawForest(ctx, cam, flight, skyName);
  drawRunway(ctx, cam, flight.home, skyName, flight, false);
  drawRunway(ctx, cam, flight.dest, skyName, flight, !flight.nextRing);
  drawRings(ctx, cam, flight, simTime);
  particles.draw(ctx, cam);
  drawAircraft(ctx, cam, flight, lastControls, simTime);

  if (screen === SCREEN.TITLE) {
    drawTitle(ctx, cam.width, cam.height, selectedRoute, best, simTime);
  } else {
    drawHud(ctx, cam, flight, simTime);
    if (screen === SCREEN.PAUSED) drawPaused(ctx, cam.width, cam.height);
    if (screen === SCREEN.HELP) drawHelp(ctx, cam.width, cam.height);
    if (screen === SCREEN.RESULTS) {
      drawResults(ctx, cam.width, cam.height, flight, best[flight.routeIndex]);
    }
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0, now - lastTime));
  lastTime = now;
  if (!shot) simTime += dt;
  const controls = step(dt);
  if (controls) lastControls = controls;
  if (screen === SCREEN.TITLE && !shot) {
    // Slow cinematic orbit behind the title: the plane parked on the strip
    // at dusk, prop ticking over.
    flight.propAngle += dt * 9;
    flight.heading += dt * 0.05;
  }
  draw();
  requestAnimationFrame(frame);
}

announce('Aurora Courier. Press Enter to fly, H for help.');
requestAnimationFrame(frame);
