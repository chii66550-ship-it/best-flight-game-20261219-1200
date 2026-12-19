// Glass-cockpit HUD over the chase view: compass tape, speed and altitude
// tapes, pitch ladder with flight-path marker, an instrument cluster
// (attitude ball, throttle, fuel, flaps), a route minimap and the mission
// banner. Everything a screenshot needs to read as a flight game at a glance.
import { angleWrap } from './flight.js';
import { groundHeight } from './terrain.js';

const PANEL = 'rgba(8,16,32,0.62)';
const EDGE = 'rgba(140,210,255,0.55)';
const TEXT = '#eaf4ff';
const GOLD = '#ffcd4a';
const CYAN = '#7fe3ff';

export function drawHud(ctx, cam, flight, time) {
  const W = cam.width, H = cam.height;
  drawCompass(ctx, W, flight);
  drawTape(ctx, 26, H * 0.30, 'SPD', Math.round(flight.speed * 1.944), 'kt',
    flight.speed * 1.944, 10, flight.stalled ? '#ff5a4e' : TEXT);
  drawTape(ctx, W - 96, H * 0.30, 'ALT', Math.round(flight.alt * 3.281), 'ft',
    flight.alt * 3.281, 200, TEXT);
  drawPitchLadder(ctx, cam, flight);
  drawObjectiveMarker(ctx, cam, flight, time);
  drawInstruments(ctx, W, H, flight);
  drawMinimap(ctx, W, H, flight);
  drawMissionBanner(ctx, W, flight);
  drawWarnings(ctx, W, H, flight, time);
  if (flight.messageTimer > 0 && flight.message) {
    ctx.save();
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(flight.message).width + 36;
    panel(ctx, W / 2 - w / 2, 92, w, 34, 9);
    ctx.fillStyle = TEXT;
    ctx.fillText(flight.message, W / 2, 115);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawCompass(ctx, W, flight) {
  const w = Math.min(460, W * 0.44), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 40, 9);
  const headingDeg = ((flight.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, 36, 8);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const px = W / 2 + offset * (w / 130);
    const norm = ((deg % 360) + 360) % 360;
    ctx.strokeStyle = 'rgba(200,230,255,0.8)';
    ctx.lineWidth = norm % 30 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(px, y + 26);
    ctx.lineTo(px, y + (norm % 30 === 0 ? 16 : 21));
    ctx.stroke();
    if (norm % 30 === 0) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm]
        ?? String(norm / 10).padStart(2, '0');
      ctx.fillStyle = norm % 90 === 0 ? GOLD : TEXT;
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText(label, px, y + 14);
    }
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, y + 40);
  ctx.lineTo(W / 2 + 7, y + 40);
  ctx.lineTo(W / 2, y + 31);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT;
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, W / 2, y + 60);
}

function drawTape(ctx, x, y, label, value, unit, raw, step, colour) {
  const w = 70, h = 210;
  panel(ctx, x, y, w, h, 9);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 8);
  ctx.clip();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const base = Math.round(raw / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    if (v < 0) continue;
    const py = y + h / 2 - (v - raw) * (h / (step * 7));
    ctx.strokeStyle = 'rgba(200,230,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(x + w - 14, py);
    ctx.lineTo(x + w - 5, py);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,238,255,0.9)';
    ctx.fillText(String(v), x + 7, py + 4);
  }
  ctx.restore();
  // Current value box.
  ctx.beginPath();
  ctx.roundRect(x + 4, y + h / 2 - 17, w - 8, 34, 6);
  ctx.fillStyle = 'rgba(10,30,58,0.92)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(value), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = CYAN;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(`${label} · ${unit}`, x + w / 2, y - 8);
}

function drawPitchLadder(ctx, cam, flight) {
  const cx = cam.cx, cy = cam.cy;
  ctx.save();
  ctx.strokeStyle = 'rgba(160,235,255,0.85)';
  ctx.fillStyle = 'rgba(160,235,255,0.9)';
  ctx.lineWidth = 1.8;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const deg of [-20, -10, 10, 20]) {
    const py = cy - (deg * Math.PI / 180 - flight.pitch) * cam.focal * 0.62;
    if (py < 70 || py > cam.height - 190) continue;
    const half = deg > 0 ? 62 : 62;
    ctx.beginPath();
    ctx.moveTo(cx - half, py);
    ctx.lineTo(cx - 26, py);
    ctx.moveTo(cx + 26, py);
    ctx.lineTo(cx + half, py);
    if (deg < 0) {           // below-horizon rungs get end ticks down
      ctx.moveTo(cx - half, py); ctx.lineTo(cx - half, py + 8);
      ctx.moveTo(cx + half, py); ctx.lineTo(cx + half, py + 8);
    }
    ctx.stroke();
    ctx.fillText(String(Math.abs(deg)), cx - half - 14, py + 4);
    ctx.fillText(String(Math.abs(deg)), cx + half + 14, py + 4);
  }
  // Waterline symbol and flight-path marker.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.lineTo(cx - 12, cy + 7);
  ctx.moveTo(cx + 34, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.lineTo(cx + 12, cy + 7);
  ctx.stroke();
  const fpmY = cy - Math.atan2(flight.verticalSpeed, Math.max(18, flight.speed))
    * cam.focal * 0.62;
  ctx.strokeStyle = '#8affc9';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, fpmY, 9, 0, Math.PI * 2);
  ctx.moveTo(cx - 20, fpmY); ctx.lineTo(cx - 9, fpmY);
  ctx.moveTo(cx + 9, fpmY); ctx.lineTo(cx + 20, fpmY);
  ctx.moveTo(cx, fpmY - 9); ctx.lineTo(cx, fpmY - 17);
  ctx.stroke();
  // Bank pointer arc.
  ctx.strokeStyle = 'rgba(200,230,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75);
  ctx.stroke();
  const bankAngle = -Math.PI / 2 + flight.bank;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(bankAngle) * 118, cy + Math.sin(bankAngle) * 118);
  ctx.lineTo(cx + Math.cos(bankAngle - 0.05) * 104, cy + Math.sin(bankAngle - 0.05) * 104);
  ctx.lineTo(cx + Math.cos(bankAngle + 0.05) * 104, cy + Math.sin(bankAngle + 0.05) * 104);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawObjectiveMarker(ctx, cam, flight, time) {
  const obj = flight.objective();
  const p = cam.project(obj.x, obj.alt, obj.z);
  const label = obj.isRunway
    ? `LAND · ${(obj.distance / 1000).toFixed(1)} km`
    : `RING ${flight.ringIndex + 1}/${flight.route.rings.length} · ${(obj.distance / 1000).toFixed(1)} km`;
  ctx.save();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const onScreen = p && p.x > 70 && p.x < cam.width - 70 && p.y > 80 && p.y < cam.height - 170;
  if (onScreen) {
    const r = 15 + Math.sin(time * 4) * 2.4;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r);
    ctx.lineTo(p.x - r, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(6,14,28,0.72)';
    const w = ctx.measureText(label).width + 18;
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2, p.y + r + 6, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(label, p.x, p.y + r + 21);
  } else {
    // Edge arrow pointing the way to turn.
    const rel = angleWrap(obj.bearing - flight.heading);
    const cx = cam.cx, cy = cam.cy;
    const ex = cx + Math.sin(rel) * (cam.width * 0.36);
    const ey = cy - Math.cos(rel) * (cam.height * 0.30) * 0.55;
    ctx.translate(ex, ey);
    ctx.rotate(rel);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 8);
    ctx.lineTo(0, 2);
    ctx.lineTo(-13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-rel);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(label, 0, 30);
  }
  ctx.restore();
}

function drawInstruments(ctx, W, H, flight) {
  const y = H - 104;
  panel(ctx, 22, y, 318, 86, 12);
  // Attitude ball.
  const ax = 74, ay = y + 43, ar = 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-flight.bank);
  const pitchPx = flight.pitch * 52;
  ctx.fillStyle = '#2e7fc4';
  ctx.fillRect(-ar - 8, -ar - 8 + pitchPx, (ar + 8) * 2, ar + 8);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-ar - 8, pitchPx, (ar + 8) * 2, ar + 8);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-ar, pitchPx);
  ctx.lineTo(ar, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax - 20, ay);
  ctx.lineTo(ax - 6, ay);
  ctx.lineTo(ax - 6, ay + 5);
  ctx.moveTo(ax + 20, ay);
  ctx.lineTo(ax + 6, ay);
  ctx.lineTo(ax + 6, ay + 5);
  ctx.stroke();

  // Throttle, fuel and vertical speed bars.
  bar(ctx, 128, y + 16, 118, 'THR', flight.throttle, '#ffb84a');
  bar(ctx, 128, y + 42, 118, 'FUEL', flight.fuel,
    flight.fuel < 0.16 ? '#ff5a4e' : '#8affc9');
  ctx.fillStyle = TEXT;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const vsFpm = Math.round(flight.verticalSpeed * 196.85);
  ctx.fillText(`V/S ${vsFpm >= 0 ? '+' : ''}${vsFpm} fpm`, 128, y + 78);
  const agl = Math.max(0, flight.alt - Math.max(groundHeight(flight.x, flight.z), 0));
  ctx.fillText(`AGL ${Math.round(agl * 3.281)} ft`, 222, y + 78);
  // Flap indicator.
  ctx.fillStyle = CYAN;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('FLAP', 272, y + 24);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i <= flight.flaps ? GOLD : 'rgba(160,190,220,0.35)';
    ctx.beginPath();
    ctx.roundRect(272 + i * 17, y + 30, 13, 9, 2);
    ctx.fill();
  }
  ctx.fillStyle = TEXT;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(['UP', 'T/O', 'LAND'][flight.flaps], 272, y + 56);
  if (flight.brake) {
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('BRAKE', 272, y + 74);
  }
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = CYAN;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.beginPath();
  ctx.roundRect(x + 40, y - 6, w - 40, 12, 5);
  ctx.fillStyle = 'rgba(120,160,200,0.28)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + 40, y - 6, Math.max(4, (w - 40) * Math.max(0, Math.min(1, frac))), 12, 5);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawMinimap(ctx, W, H, flight) {
  const size = 172, x = W - size - 22, y = H - size - 18;
  panel(ctx, x, y, size, size, 12);
  const scale = size / 11500;
  const px = (wx) => x + size / 2 + wx * scale;
  const pz = (wz) => y + size / 2 - wz * scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(16,52,92,0.85)';
  ctx.fillRect(x, y, size, size);
  // Island silhouette from the same heightfield, coarse.
  for (let gx = -5600; gx <= 5600; gx += 420) {
    for (let gz = -5600; gz <= 5600; gz += 420) {
      const h = groundHeight(gx, gz);
      if (h < 0) continue;
      ctx.fillStyle = h > 620 ? 'rgba(226,234,244,0.95)'
        : h > 260 ? 'rgba(122,132,104,0.95)' : 'rgba(66,118,78,0.95)';
      ctx.fillRect(px(gx) - 3.4, pz(gz) - 3.4, 6.8, 6.8);
    }
  }
  // Route line home → rings → destination.
  const points = [[flight.home.x, flight.home.z],
    ...flight.route.rings.map(([rx, rz]) => [rx, rz]),
    [flight.dest.x, flight.dest.z]];
  ctx.strokeStyle = 'rgba(255,205,74,0.75)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  points.forEach(([wx, wz], i) => (i ? ctx.lineTo(px(wx), pz(wz)) : ctx.moveTo(px(wx), pz(wz))));
  ctx.stroke();
  ctx.setLineDash([]);
  flight.route.rings.forEach(([rx, rz], i) => {
    ctx.fillStyle = i < flight.ringIndex ? '#6effaa'
      : i === flight.ringIndex ? GOLD : 'rgba(127,227,255,0.85)';
    ctx.beginPath();
    ctx.arc(px(rx), pz(rz), i === flight.ringIndex ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  for (const strip of [flight.home, flight.dest]) {
    ctx.save();
    ctx.translate(px(strip.x), pz(strip.z));
    ctx.rotate(-strip.heading);
    ctx.fillStyle = '#f2f6fb';
    ctx.fillRect(-2, -8, 4, 16);
    ctx.restore();
  }
  // Own ship.
  ctx.save();
  ctx.translate(px(flight.x), pz(flight.z));
  ctx.rotate(flight.heading);
  ctx.fillStyle = '#ff7847';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = CYAN;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROUTE MAP', x + 10, y + 17);
  ctx.fillStyle = TEXT;
  ctx.textAlign = 'right';
  ctx.fillText('N ↑', x + size - 10, y + 17);
}

function drawMissionBanner(ctx, W, flight) {
  const x = 22, y = 14;
  panel(ctx, x, y, 252, 62, 10);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(flight.route.name, x + 14, y + 23);
  ctx.fillStyle = TEXT;
  ctx.font = '600 13px system-ui, sans-serif';
  const rings = `${flight.ringIndex}/${flight.route.rings.length} rings`;
  const mins = Math.floor(flight.elapsed / 60);
  const secs = String(Math.floor(flight.elapsed % 60)).padStart(2, '0');
  ctx.fillText(`${rings} · ${mins}:${secs} · score ${flight.score}`, x + 14, y + 45);
  // Ring progress pips.
  flight.route.rings.forEach((_, i) => {
    ctx.fillStyle = i < flight.ringIndex ? '#6effaa'
      : i === flight.ringIndex ? GOLD : 'rgba(160,190,220,0.4)';
    ctx.beginPath();
    ctx.arc(x + 176 + i * 15, y + 19, 4.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawWarnings(ctx, W, H, flight, time) {
  const warnings = flight.warnings();
  if (!warnings.length) return;
  if ((time * 2.4) % 1 > 0.72) return;      // flash
  ctx.save();
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  warnings.forEach((warning, i) => {
    const w = ctx.measureText(warning).width + 40;
    const y = H * 0.24 + i * 46;
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, y, w, 38, 8);
    ctx.fillStyle = 'rgba(120,16,10,0.82)';
    ctx.fill();
    ctx.strokeStyle = '#ff6a55';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe2da';
    ctx.fillText(warning, W / 2, y + 27);
  });
  ctx.restore();
}
