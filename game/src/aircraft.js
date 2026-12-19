// The courier plane itself, drawn in chase view: a high-wing single with a
// spinning prop, mail-pod belly, blinking nav lights and control surfaces
// that move with your inputs. Bank and pitch lean the whole airframe.

export function drawAircraft(ctx, cam, flight, input, time) {
  const p = cam.project(flight.x, flight.alt, flight.z);
  if (!p) return;
  const s = Math.min(1.85, Math.max(1.15, p.scale * 0.115)); // screen size unit
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-flight.bank * 0.46);
  const pitchSquash = 1 - Math.abs(flight.pitch) * 0.24;
  ctx.scale(s, s * pitchSquash);

  const ink = '#16233c';
  const body = '#e8eef6';
  const accent = '#e4572e';       // courier orange
  const shade = '#b9c7da';

  // Propeller blur disc and spinner, ahead of the cowling.
  const propR = 30;
  const blur = ctx.createRadialGradient(0, -6, 2, 0, -6, propR);
  blur.addColorStop(0, 'rgba(30,40,60,0.05)');
  blur.addColorStop(0.78, 'rgba(30,40,60,0.16)');
  blur.addColorStop(0.96, 'rgba(30,40,60,0.34)');
  blur.addColorStop(1, 'rgba(30,40,60,0)');
  ctx.fillStyle = blur;
  ctx.beginPath();
  ctx.ellipse(0, -6, propR, propR * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,44,0.55)';
  ctx.lineWidth = 3.4;
  for (let blade = 0; blade < 2; blade++) {
    const a = flight.propAngle + blade * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 5, -6 + Math.sin(a) * 5);
    ctx.lineTo(Math.cos(a) * (propR - 3), -6 + Math.sin(a) * (propR - 3) * 0.94);
    ctx.stroke();
  }

  // Wings with dihedral, ailerons deflecting against the roll input.
  const roll = input.roll || 0;
  for (const side of [-1, 1]) {
    ctx.fillStyle = body;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 7, -2);
    ctx.lineTo(side * 86, -16 - Math.abs(flight.bank) * 4);
    ctx.lineTo(side * 90, -9);
    ctx.lineTo(side * 10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Orange wing band and aileron.
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(side * 58, -12.4);
    ctx.lineTo(side * 74, -14.6);
    ctx.lineTo(side * 75, -8.4);
    ctx.lineTo(side * 59, -5.4);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(side * 66, -4);
    ctx.rotate(side * roll * 0.34);
    ctx.fillStyle = shade;
    ctx.fillRect(side > 0 ? -14 : -2, -2.4, 16, 4.6);
    ctx.restore();
    // Flap droop on the inner trailing edge.
    if (flight.flaps > 0) {
      ctx.fillStyle = shade;
      ctx.save();
      ctx.translate(side * 26, 7);
      ctx.rotate(side * flight.flaps * 0.16);
      ctx.fillRect(side > 0 ? -16 : 0, -1.6, 16, 4.2);
      ctx.restore();
    }
  }

  // Tailplane and fin, rudder kicked with the turn.
  ctx.fillStyle = body;
  ctx.strokeStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-34, 26);
  ctx.lineTo(34, 26);
  ctx.lineTo(28, 33);
  ctx.lineTo(-28, 33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-3, 30);
  ctx.lineTo(0, 8);
  ctx.lineTo(5, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(1, 30);
  ctx.rotate(roll * 0.3);
  ctx.fillStyle = shade;
  ctx.fillRect(-2.4, -3, 5.4, 9);
  ctx.restore();

  // Fuselage, seen from behind-above: spine, cabin glass, mail pod.
  const hull = ctx.createLinearGradient(-15, 0, 15, 0);
  hull.addColorStop(0, shade);
  hull.addColorStop(0.5, body);
  hull.addColorStop(1, shade);
  ctx.fillStyle = hull;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(13, -20, 15, -4, 12, 14);
  ctx.bezierCurveTo(10, 26, 5, 33, 0, 34);
  ctx.bezierCurveTo(-5, 33, -10, 26, -12, 14);
  ctx.bezierCurveTo(-15, -4, -13, -20, 0, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cabin glass with a sky reflection streak.
  const glass = ctx.createLinearGradient(-9, -18, 9, -2);
  glass.addColorStop(0, '#7fd4ff');
  glass.addColorStop(0.55, '#1d4e79');
  glass.addColorStop(1, '#0e2c4a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -11, 8.6, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5.5, -17);
  ctx.lineTo(1.5, -6);
  ctx.stroke();
  // Courier stripe and mail pod under the belly.
  ctx.fillStyle = accent;
  ctx.fillRect(-11.5, 8, 23, 4.6);
  ctx.fillStyle = '#f4f7fb';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 21, 8.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAIL', 0, 23.5);
  // Spinner.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(0, -22, 4.6, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Landing gear legs when slow or on the ground.
  if (flight.groundRoll || flight.speed < 46) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, 16);
      ctx.lineTo(side * 15, 31);
      ctx.stroke();
      ctx.fillStyle = '#1b2436';
      ctx.beginPath();
      ctx.ellipse(side * 16, 34, 4.4, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  const blink = (time * 1.4) % 1 < 0.12;
  glowDot(ctx, -89, -11, '#ff3b30', 3.2);
  glowDot(ctx, 89, -11, '#2eff7a', 3.2);
  if (blink) glowDot(ctx, 0, 35, '#ffffff', 4.6);
  // Landing light beam on final.
  if (!flight.groundRoll && flight.flaps === 2) {
    const beam = ctx.createRadialGradient(0, -16, 2, 0, -16, 120);
    beam.addColorStop(0, 'rgba(255,244,200,0.20)');
    beam.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-46, -128);
    ctx.lineTo(46, -128);
    ctx.lineTo(4, -18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function glowDot(ctx, x, y, colour, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}
