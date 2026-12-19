// Chase-camera renderer: a software 3D pipeline on Canvas 2D. The terrain
// is a heightfield mesh re-sampled around the aircraft every frame, shaded
// flat with distance fog; sky, aurora, sea, townships, forest, runways and
// the route rings are all drawn from the same projection, so what the
// screenshots show is exactly what the player flies through.
import { SKIES } from './config.js';
import { groundHeight, surfaceColour, townHouses, treeAt } from './terrain.js';
import { angleWrap } from './flight.js';

export class Camera {
  constructor(width, height) {
    this.resize(width, height);
  }
  resize(width, height) {
    this.width = width;
    this.height = height;
    this.cx = width / 2;
    this.cy = height * 0.46;
    this.focal = height * 0.92;
  }
  /** Place the camera behind and above the aircraft, partly banked with it. */
  follow(flight, time) {
    const h = flight.heading;
    const pitch = flight.pitch * 0.72;
    const back = flight.groundRoll ? 38 : 47;
    const lift = flight.groundRoll ? 6.5 : 8.5;
    const bob = Math.sin(time * 1.7) * 0.35 * Math.min(1, flight.speed / 60);
    this.x = flight.x - Math.sin(h) * back;
    this.z = flight.z - Math.cos(h) * back;
    this.y = flight.alt + lift + bob;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    this.fwd = [Math.sin(h) * cp, sp, Math.cos(h) * cp];
    let right = [this.fwd[2], 0, -this.fwd[0]];
    const rl = Math.hypot(right[0], right[2]) || 1;
    right = [right[0] / rl, 0, right[2] / rl];
    let up = cross(this.fwd, right);
    const roll = -flight.bank * 0.52;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    this.right = [
      right[0] * cr + up[0] * sr, right[1] * cr + up[1] * sr, right[2] * cr + up[2] * sr,
    ];
    this.up = [
      up[0] * cr - right[0] * sr, up[1] * cr - right[1] * sr, up[2] * cr - right[2] * sr,
    ];
    this.heading = h;
    this.pitch = pitch;
  }
  /** Project a world point; null when behind the camera. */
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const cz = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2];
    if (cz < 4) return null;
    const cx = dx * this.right[0] + dy * this.right[1] + dz * this.right[2];
    const cy = dx * this.up[0] + dy * this.up[1] + dz * this.up[2];
    return {
      x: this.cx + (cx / cz) * this.focal,
      y: this.cy - (cy / cz) * this.focal,
      depth: cz,
      scale: this.focal / cz,
    };
  }
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function fogged(rgb, fog, depth) {
  const t = Math.min(0.88, Math.pow(depth / 7800, 1.45));
  return `rgb(${mix(rgb[0], fog[0], t) | 0},${mix(rgb[1], fog[1], t) | 0},${mix(rgb[2], fog[2], t) | 0})`;
}
function mix(a, b, t) { return a + (b - a) * t; }

// --- Sky -------------------------------------------------------------------

export function drawSky(ctx, cam, skyName, flight, time) {
  const sky = SKIES[skyName];
  const grad = ctx.createLinearGradient(0, 0, 0, cam.height);
  for (const [at, colour] of sky.stops) grad.addColorStop(at, colour);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.width, cam.height);

  // Stars, pinned to the sky sphere so they wheel as you turn.
  if (sky.stars > 0.03) {
    ctx.save();
    for (let i = 0; i < 190; i++) {
      const az = hash(i, 11) * Math.PI * 2;
      const el = 0.12 + hash(i, 23) * 1.2;
      const rel = angleWrap(az - cam.heading);
      if (Math.abs(rel) > 1.25) continue;
      const x = cam.cx + Math.tan(rel) * cam.focal;
      const y = cam.cy - Math.tan(el - cam.pitch) * cam.focal;
      if (y < -4 || y > cam.height * 0.72) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + i * 1.7);
      ctx.globalAlpha = sky.stars * tw * Math.min(1, el * 2.2);
      ctx.fillStyle = '#e8efff';
      const s = hash(i, 37) > 0.9 ? 2 : 1.2;
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }

  // Sun or moon with a halo, placed by azimuth/elevation.
  const rel = angleWrap(sky.sunAzimuth - cam.heading);
  if (Math.abs(rel) < 1.35) {
    const sx = cam.cx + Math.tan(rel) * cam.focal;
    const sy = cam.cy - Math.tan(sky.sunElevation - cam.pitch) * cam.focal;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, cam.height * 0.55);
    halo.addColorStop(0, sky.sunGlow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, cam.width, cam.height);
    ctx.beginPath();
    ctx.arc(sx, sy, skyName === 'night' ? 17 : 24, 0, Math.PI * 2);
    ctx.fillStyle = sky.sunCore;
    ctx.fill();
    if (skyName === 'night') {           // crescent shadow
      ctx.beginPath();
      ctx.arc(sx + 8, sy - 4, 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,20,48,0.92)';
      ctx.fill();
    }
  }

  if (sky.aurora > 0.03) drawAurora(ctx, cam, sky.aurora, time);
  drawClouds(ctx, cam, flight, sky, time);
}

function drawAurora(ctx, cam, strength, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let band = 0; band < 3; band++) {
    const baseY = cam.height * (0.10 + band * 0.075);
    const amp = 26 + band * 14;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let x = -40; x <= cam.width + 40; x += 26) {
        const sway = Math.sin(x * 0.004 + time * 0.24 + band * 1.9) * amp
          + Math.sin(x * 0.011 - time * 0.13 + band) * amp * 0.4
          - cam.heading * 60;
        const y = baseY + sway + pass * 30;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 130);
      const hue = band === 2 ? '150,110,255' : '70,255,170';
      grad.addColorStop(0, `rgba(${hue},${0.20 * strength})`);
      grad.addColorStop(1, `rgba(${hue},0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = pass === 0 ? 44 : 90;
      ctx.stroke();
    }
    // Vertical rays shimmering inside the band.
    ctx.globalAlpha = 0.045 * strength;
    ctx.strokeStyle = '#8affc9';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const x = ((i * 173 + Math.sin(time * 0.4 + i) * 22) % (cam.width + 80)) - 40;
      const top = baseY + Math.sin(x * 0.004 + time * 0.24 + band * 1.9) * amp - 16;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + 5, top + 44 + hash(i, band) * 26);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawClouds(ctx, cam, flight, sky, time) {
  ctx.save();
  const cell = 1500;
  const ci = Math.floor(flight.x / cell), cj = Math.floor(flight.z / cell);
  for (let i = ci - 3; i <= ci + 3; i++) {
    for (let j = cj - 3; j <= cj + 3; j++) {
      if (hash(i, j) < 0.42) continue;
      const x = i * cell + hash(i * 3, j) * cell + Math.sin(time * 0.01 + i) * 30;
      const z = j * cell + hash(i, j * 5) * cell;
      const y = 760 + hash(i * 7, j * 7) * 420;
      const p = cam.project(x, y, z);
      if (!p || p.depth > 9000) continue;
      const w = 620 * p.scale;
      if (w < 26) continue;
      const alpha = 0.34 * Math.min(1, p.depth / 1400);
      for (let puff = 0; puff < 6; puff++) {
        const ox = (hash(i + puff, j) - 0.5) * w * 1.15;
        const oy = (hash(i, j + puff) - 0.5) * w * 0.16;
        const r = w * (0.16 + hash(puff, i + j) * 0.15);
        const g = ctx.createRadialGradient(p.x + ox, p.y + oy, 1, p.x + ox, p.y + oy, r);
        const tint = sky.ambient > 0.6 ? '255,226,205' : '190,205,235';
        g.addColorStop(0, `rgba(${tint},${alpha})`);
        g.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x + ox, p.y + oy, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// --- Terrain and sea ---------------------------------------------------------

const ROWS = 44;
const COLS = 56;

export function drawTerrain(ctx, cam, flight, skyName, time) {
  const sky = SKIES[skyName];
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const rightX = cosH, rightZ = -sinH;
  // Sample grid: rows recede geometrically, columns fan out with distance,
  // so detail is dense under the aircraft and cheap at the horizon.
  const grid = [];
  for (let r = 0; r <= ROWS; r++) {
    const depth = -140 + Math.pow(r / ROWS, 1.85) * 6400;
    const halfWidth = 340 + Math.max(0, depth) * 0.92;
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const u = (c / COLS) * 2 - 1;
      const lateral = u * halfWidth;
      const x = flight.x + sinH * depth + rightX * lateral;
      const z = flight.z + cosH * depth + rightZ * lateral;
      const h = groundHeight(x, z);
      row.push({ x, z, h, p: cam.project(x, Math.max(h, 0), z), depth });
    }
    grid.push(row);
  }
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = grid[r][c], b = grid[r][c + 1];
      const d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const avgH = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(a.h - d.h) / 220 + Math.abs(b.h - e.h) / 220;
      let rgb;
      if (avgH < 0.5) {
        // Sea: deep polar blue with a sun glitter lane.
        const glitter = hash(Math.floor(a.x / 130), Math.floor(a.z / 130)
          + Math.floor(time * 1.6));
        const sparkle = glitter > 0.93 ? 52 : glitter * 12;
        rgb = [22 + sparkle, 58 + sparkle, 96 + sparkle * 1.2];
        const light = 0.45 + sky.ambient * 0.75;
        rgb = rgb.map((v) => v * light + 8);
      } else {
        rgb = surfaceColour(avgH, slope, a.x, a.z, sky);
      }
      const shade = 1 + Math.max(-0.22, Math.min(0.22, (e.h - a.h) / 260));
      ctx.fillStyle = fogged(rgb.map((v) => v * shade), sky.fog, Math.max(0, a.depth));
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

// --- Forest and townships ----------------------------------------------------

export function drawForest(ctx, cam, flight, skyName) {
  const sky = SKIES[skyName];
  const cell = 170;
  const ci = Math.floor(flight.x / cell), cj = Math.floor(flight.z / cell);
  const trees = [];
  for (let i = ci - 9; i <= ci + 9; i++) {
    for (let j = cj - 9; j <= cj + 9; j++) {
      const tree = treeAt(i, j);
      if (!tree) continue;
      const dist = Math.hypot(tree.x - flight.x, tree.z - flight.z);
      if (dist > 1550) continue;
      trees.push({ ...tree, dist });
    }
  }
  trees.sort((a, b) => b.dist - a.dist);
  for (const tree of trees) {
    const base = cam.project(tree.x, tree.h, tree.z);
    const top = cam.project(tree.x, tree.h + tree.size, tree.z);
    if (!base || !top) continue;
    const w = Math.max(1.5, tree.size * 0.34 * base.scale);
    const shade = 0.4 + sky.ambient * 0.7;
    ctx.fillStyle = fogged([26 * shade + 8, 62 * shade + 10, 44 * shade + 12],
      sky.fog, tree.dist);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - w, base.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(235,242,250,0.75)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x - w * 0.34, top.y + (base.y - top.y) * 0.3);
    ctx.lineTo(top.x + w * 0.34, top.y + (base.y - top.y) * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawTowns(ctx, cam, flight, skyName, time) {
  const sky = SKIES[skyName];
  const houses = townHouses()
    .map((house) => ({ ...house, dist: Math.hypot(house.x - flight.x, house.z - flight.z) }))
    .filter((house) => house.dist < 3400)
    .sort((a, b) => b.dist - a.dist);
  for (const house of houses) {
    const ground = Math.max(groundHeight(house.x, house.z), 1);
    const base = cam.project(house.x, ground, house.z);
    if (!base) continue;
    const w = Math.max(1.6, house.w * base.scale);
    const tall = Math.max(2, house.tall * base.scale);
    const wall = 0.35 + sky.ambient * 0.55;
    ctx.fillStyle = fogged([92 * wall + 14, 78 * wall + 12, 84 * wall + 16],
      sky.fog, house.dist);
    ctx.fillRect(base.x - w / 2, base.y - tall, w, tall);
    ctx.fillStyle = fogged([58 * wall + 10, 48 * wall + 8, 58 * wall + 12],
      sky.fog, house.dist);
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.62, base.y - tall);
    ctx.lineTo(base.x, base.y - tall - w * 0.34);
    ctx.lineTo(base.x + w * 0.62, base.y - tall);
    ctx.closePath();
    ctx.fill();
    // Lit windows: the townships glow against the polar dusk.
    if (sky.townLights > 0.05 && w > 4) {
      const cols = Math.max(1, Math.floor(w / 7));
      const rows = Math.max(1, Math.floor(tall / 8));
      for (let cx = 0; cx < cols; cx++) {
        for (let cy = 0; cy < rows; cy++) {
          if (hash(cx * 31 + house.x, cy * 17 + house.z) < 0.42) continue;
          const flicker = 0.82 + 0.18 * Math.sin(time * 3 + house.x + cx);
          ctx.fillStyle = `rgba(255,${196 + house.warm * 40 | 0},110,`
            + `${0.9 * sky.townLights * flicker})`;
          ctx.fillRect(base.x - w / 2 + 2 + cx * 7, base.y - tall + 3 + cy * 8, 3, 4);
        }
      }
    } else if (sky.townLights > 0.05) {
      ctx.fillStyle = `rgba(255,205,120,${0.75 * sky.townLights})`;
      ctx.fillRect(base.x - 1, base.y - tall * 0.6, 2.4, 2.4);
    }
  }
}

// --- Runways -----------------------------------------------------------------

export function drawRunway(ctx, cam, runway, skyName, flight, isDestination) {
  const sky = SKIES[skyName];
  const half = runway.length / 2, halfW = runway.width / 2;
  const corner = (along, across) => cam.project(
    runway.x + runway.dx * along + runway.dz * across,
    runway.height + 0.6,
    runway.z + runway.dz * along - runway.dx * across,
  );
  const c1 = corner(-half, -halfW), c2 = corner(-half, halfW);
  const c3 = corner(half, halfW), c4 = corner(half, -halfW);
  if (!c1 || !c2 || !c3 || !c4) return;
  const dist = Math.hypot(runway.x - flight.x, runway.z - flight.z);
  const apron = fogged([70, 72, 78], sky.fog, dist);
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y);
  ctx.lineTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y);
  ctx.closePath();
  ctx.fill();

  const paint = (along, across, len, wid, colour) => {
    const p1 = corner(along - len / 2, across - wid / 2);
    const p2 = corner(along - len / 2, across + wid / 2);
    const p3 = corner(along + len / 2, across + wid / 2);
    const p4 = corner(along + len / 2, across - wid / 2);
    if (!p1 || !p2 || !p3 || !p4) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
  };
  // Centreline dashes and threshold piano keys at both ends.
  for (let along = -half + 70; along < half - 60; along += 92) {
    paint(along, 0, 44, 1.6, 'rgba(245,248,252,0.92)');
  }
  for (const end of [-half + 26, half - 26]) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      paint(end, k * 5.4, 34, 3.2, 'rgba(245,248,252,0.95)');
    }
  }
  paint(0, -halfW + 1.2, runway.length, 1.1, 'rgba(245,248,252,0.8)');
  paint(0, halfW - 1.2, runway.length, 1.1, 'rgba(245,248,252,0.8)');

  // Edge lights and a beacon; the destination pulses gold once rings clear.
  const beaconColour = isDestination ? '255,196,64' : '140,220,255';
  for (let along = -half; along <= half; along += 90) {
    for (const side of [-halfW - 3, halfW + 3]) {
      const p = corner(along, side);
      if (!p) continue;
      const r = Math.max(1.4, 1.1 * p.scale);
      ctx.fillStyle = `rgba(${beaconColour},0.95)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - r, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI glide-slope lights beside the near threshold.
  const glide = (flight.alt - runway.height) / Math.max(1, dist);
  for (let i = 0; i < 4; i++) {
    const p = corner(-half + 60, -halfW - 14 - i * 7);
    if (!p) continue;
    const white = glide > 0.028 + i * 0.016;
    ctx.fillStyle = white ? '#ffffff' : '#ff4040';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3, Math.max(2, 1.3 * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Route rings ---------------------------------------------------------------

/** Ring orientation: facing back along the course so you fly through it. */
export function ringFrame(route, index) {
  const [x, z, alt] = route.rings[index];
  const prev = index === 0
    ? route.home
    : { x: route.rings[index - 1][0], z: route.rings[index - 1][1] };
  let nx = x - prev.x, nz = z - prev.z;
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl; nz /= nl;
  return { x, z, alt, nx, nz, rx: nz, rz: -nx };
}

export function drawRings(ctx, cam, flight, time) {
  const route = flight.route;
  // Farthest first so nearer rings paint over.
  const order = route.rings.map((_, i) => i)
    .sort((a, b) => distTo(flight, route.rings[b]) - distTo(flight, route.rings[a]));
  for (const index of order) {
    const frame = ringFrame(route, index);
    const radius = route.ringRadius;
    const state = index < flight.ringIndex ? 'passed'
      : index === flight.ringIndex ? 'next' : 'ahead';
    const ringDist = distTo(flight, route.rings[index]);
    if (state === 'passed' && ringDist > 650) continue;
    if (state === 'ahead' && ringDist > 4300) continue;
    const points = [];
    let visible = true;
    for (let s = 0; s <= 40; s++) {
      const a = (s / 40) * Math.PI * 2;
      const px = frame.x + frame.rx * Math.cos(a) * radius;
      const pz = frame.z + frame.rz * Math.cos(a) * radius;
      const py = frame.alt + Math.sin(a) * radius;
      const p = cam.project(px, py, pz);
      if (!p) { visible = false; break; }
      points.push(p);
    }
    if (!visible) continue;
    const centre = cam.project(frame.x, frame.alt, frame.z);
    const pulse = state === 'next' ? 0.75 + 0.25 * Math.sin(time * 4.2) : 1;
    const colours = {
      next: `rgba(255,205,74,${0.98 * pulse})`,
      ahead: 'rgba(120,225,255,0.5)',
      passed: 'rgba(110,255,170,0.35)',
    };
    if (state === 'next' && centre) {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = `rgba(255,205,74,${0.10 * pulse})`;
      ctx.fill();
    }
    for (const [width, alpha] of [[9, 0.18], [4.5, 0.55], [2.2, 1]]) {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.strokeStyle = colours[state];
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.2, width * (centre ? Math.min(1.6, centre.scale * 0.55) : 1));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Orbiting guide lights on the next ring, plus its number.
    if (state === 'next' && centre && centre.depth < 4200) {
      for (let k = 0; k < 6; k++) {
        const a = time * 1.5 + (k / 6) * Math.PI * 2;
        const p = cam.project(
          frame.x + frame.rx * Math.cos(a) * radius,
          frame.alt + Math.sin(a) * radius,
          frame.z + frame.rz * Math.cos(a) * radius,
        );
        if (!p) continue;
        ctx.fillStyle = '#fff2c4';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, 2.4 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      if (centre.depth > 260) {
        ctx.fillStyle = 'rgba(255,240,200,0.95)';
        ctx.font = `700 ${Math.max(13, Math.min(30, 26 * centre.scale))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(String(index + 1), centre.x, centre.y + 6);
      }
    }
  }
}

function distTo(flight, [x, z]) {
  return Math.hypot(x - flight.x, z - flight.z);
}

// --- Particles -----------------------------------------------------------------

export class Particles {
  constructor() { this.items = []; }
  burst(x, y, z, colour, count = 46, speed = 26) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.items.push({
        x, y, z,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: (Math.random() - 0.5) * v,
        life: 1.15, age: 0, colour, size: 2.6 + Math.random() * 2.6,
      });
    }
  }
  trail(x, y, z) {
    this.items.push({
      x, y, z, vx: 0, vy: -1.2, vz: 0,
      life: 1.6, age: 0, colour: '235,242,250', size: 3.4, vapour: true,
    });
    if (this.items.length > 420) this.items.splice(0, this.items.length - 420);
  }
  step(dt) {
    for (const p of this.items) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (!p.vapour) p.vy -= 7 * dt;
    }
    this.items = this.items.filter((p) => p.age < p.life);
  }
  draw(ctx, cam) {
    for (const p of this.items) {
      const s = cam.project(p.x, p.y, p.z);
      if (!s) continue;
      const fade = 1 - p.age / p.life;
      ctx.fillStyle = `rgba(${p.colour},${(p.vapour ? 0.20 : 0.9) * fade})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(1, p.size * s.scale * (p.vapour ? 1 + p.age : 1)),
        0, Math.PI * 2);
      ctx.fill();
    }
  }
}
