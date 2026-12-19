// Title, help, pause and results overlays, drawn over the live 3D scene so
// the island is always behind the words.
import { ROUTES } from './config.js';
import { CONTROLS } from './input.js';
import { PHASE } from './flight.js';

export const SCREEN = {
  TITLE: 'title',
  FLYING: 'flying',
  PAUSED: 'paused',
  HELP: 'help',
  RESULTS: 'results',
};

function dim(ctx, W, H, alpha = 0.42) {
  ctx.fillStyle = `rgba(5,10,24,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function card(ctx, W, H, w, h) {
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(8,18,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  return { x, y, w, h };
}

export function drawTitle(ctx, W, H, selectedRoute, best, time) {
  dim(ctx, W, H, 0.30);
  ctx.textAlign = 'center';
  // Aurora wordmark.
  const grad = ctx.createLinearGradient(W / 2 - 320, 0, W / 2 + 320, 0);
  grad.addColorStop(0, '#6effaa');
  grad.addColorStop(0.5, '#7fe3ff');
  grad.addColorStop(1, '#c39bff');
  ctx.fillStyle = grad;
  ctx.font = '800 74px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(110,255,170,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillText('AURORA COURIER', W / 2, H * 0.20);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Fly the mail between island strips under the polar sky.', W / 2, H * 0.20 + 40);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(210,230,250,0.9)';
  ctx.fillText('Lift off, thread every gold ring in order, then land gently at the far strip.',
    W / 2, H * 0.20 + 68);

  // Route cards.
  const cardW = Math.min(330, W * 0.28), cardH = 168;
  const totalW = cardW * 3 + 36;
  ROUTES.forEach((route, i) => {
    const x = W / 2 - totalW / 2 + i * (cardW + 18);
    const y = H * 0.40;
    const selected = i === selectedRoute;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14);
    ctx.fillStyle = selected ? 'rgba(24,52,92,0.94)' : 'rgba(8,18,38,0.82)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffcd4a' : 'rgba(140,210,255,0.45)';
    ctx.lineWidth = selected ? 3 : 1.4;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcd4a';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(route.name, x + 18, y + 34);
    ctx.fillStyle = '#eaf4ff';
    ctx.font = '500 15px system-ui, sans-serif';
    wrapText(ctx, route.brief, x + 18, y + 62, cardW - 36, 21);
    ctx.fillStyle = '#7fe3ff';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${route.rings.length} rings · par ${route.parSeconds}s`, x + 18, y + cardH - 40);
    ctx.fillStyle = 'rgba(210,230,250,0.85)';
    ctx.fillText(best[i] ? `Best ${best[i]}` : 'Not flown yet', x + 18, y + cardH - 16);
    ctx.fillStyle = selected ? '#ffcd4a' : 'rgba(210,230,250,0.6)';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(i + 1), x + cardW - 16, y + 34);
  });

  ctx.textAlign = 'center';
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.4);
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly · 1 / 2 / 3 choose route · H help', W / 2, H * 0.40 + cardH + 56);
  ctx.fillStyle = 'rgba(210,230,250,0.9)';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('W/S pitch · A/D bank · Shift/Ctrl throttle · F flaps · Space brake · mouse hold steers',
    W / 2, H * 0.40 + cardH + 86);
}

export function drawHelp(ctx, W, H) {
  dim(ctx, W, H, 0.5);
  const { x, y } = card(ctx, W, H, Math.min(640, W - 60), Math.min(560, H - 60));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcd4a';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('How to fly the mail', W / 2, y + 48);
  ctx.font = '500 15.5px system-ui, sans-serif';
  ctx.fillStyle = '#eaf4ff';
  wrapText(ctx,
    'Throttle up on the strip, pull back past 65 knots, and follow the gold '
    + 'ring marker. Rings must be threaded in order — the centre pays best. '
    + 'When the course is clear the destination strip lights gold: slow down, '
    + 'drop landing flaps, keep two white and two red PAPI lights, and touch '
    + 'down gently. Watch the fuel gauge, mind the stall warning, and keep '
    + 'the shiny side up.',
    x + 42, y + 82, Math.min(640, W - 60) - 84, 22);
  let rowY = y + 196;
  ctx.font = '600 15px system-ui, sans-serif';
  for (const [keys, what] of CONTROLS) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fe3ff';
    ctx.fillText(keys, W / 2 - 18, rowY);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eaf4ff';
    ctx.fillText(what, W / 2 + 18, rowY);
    rowY += 26;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press H or Esc to return', W / 2, rowY + 14);
}

export function drawPaused(ctx, W, H) {
  dim(ctx, W, H, 0.45);
  card(ctx, W, H, 420, 210);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcd4a';
  ctx.font = '800 38px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 34);
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('The mail waits. The aurora does not.', W / 2, H / 2 + 2);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('P / Esc resume · R restart · H help', W / 2, H / 2 + 44);
}

export function drawResults(ctx, W, H, flight, best) {
  dim(ctx, W, H, 0.46);
  const landed = flight.phase === PHASE.LANDED;
  const { y } = card(ctx, W, H, Math.min(600, W - 60), 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = landed ? '#6effaa' : '#ff8a7a';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(landed ? 'MAIL DELIVERED' : flight.phase === PHASE.DITCHED
    ? 'DITCHED' : 'DOWN IN THE ROUGH', W / 2, y + 62);
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '500 17px system-ui, sans-serif';
  wrapText(ctx, landed ? flight.landingGrade : flight.crashReason,
    W / 2 - 240, y + 96, 480, 24, true);

  const rows = [
    ['Rings threaded', `${flight.ringIndex} / ${flight.route.rings.length}`],
    ['Flight time', formatTime(flight.elapsed)],
    ['Fuel remaining', `${Math.round(flight.fuel * 100)}%`],
    ['Touchdown sink', landed ? `${flight.touchdownSink.toFixed(1)} m/s` : '—'],
    ['Score', String(flight.score)],
    ['Route best', String(Math.max(best, flight.score))],
  ];
  let rowY = y + 168;
  ctx.font = '600 17px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7fe3ff';
    ctx.fillText(label, W / 2 - 190, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = label === 'Score' ? '#ffcd4a' : '#eaf4ff';
    if (label === 'Score') ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(value, W / 2 + 190, rowY);
    ctx.font = '600 17px system-ui, sans-serif';
    rowY += 34;
  }
  // Stars for a delivered route.
  if (landed) {
    const stars = flight.score > 5200 ? 3 : flight.score > 3800 ? 2 : 1;
    ctx.font = '40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < stars ? '#ffcd4a' : 'rgba(160,190,220,0.35)';
      ctx.fillText('★', W / 2 + (i - 1) * 56, rowY + 26);
    }
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER fly again · 1 / 2 / 3 change route · R restart', W / 2, y + 400);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, centred = false) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  const draw = (str) => {
    if (centred) {
      const prev = ctx.textAlign;
      ctx.textAlign = 'center';
      ctx.fillText(str, x + maxWidth / 2, cy);
      ctx.textAlign = prev;
    } else {
      ctx.fillText(str, x, cy);
    }
    cy += lineHeight;
  };
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      draw(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) draw(line);
  return cy;
}
