// The island chain: one analytic heightfield, so physics, rendering and the
// minimap all agree about where the ground is. Seeded value noise, no assets.

function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smooth(t) { return t * t * (3 - 2 * t); }

function valueNoise(x, z, cell) {
  const gx = x / cell, gz = z / cell;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = smooth(gx - ix), fz = smooth(gz - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x, z) {
  return valueNoise(x, z, 2600) * 0.52
    + valueNoise(x + 913, z - 471, 1300) * 0.28
    + valueNoise(x - 377, z + 1201, 640) * 0.13
    + valueNoise(x + 55, z + 733, 300) * 0.07;
}

// Airstrip pads flatten the ground around each runway so take-off and
// landing happen on level gravel, not on a mountainside.
const PADS = [];
export function registerPad(x, z, radius, height) {
  PADS.push({ x, z, radius, height });
}
export function clearPads() { PADS.length = 0; }

/** Ground height in metres at world (x, z). Negative is under the sea. */
export function groundHeight(x, z) {
  // Island falloff: the chain sits in open sea at the world edges.
  const d = Math.hypot(x, z) / 6200;
  const island = Math.max(0, 1 - d * d);
  const ridge = Math.pow(fbm(x, z), 1.7);
  let h = -46 + island * (70 + ridge * 980);
  // A carved fjord running north-west to south-east keeps a water lane
  // through the middle of the map for low, pretty flying.
  const fjord = Math.abs((x * 0.62 + z * 0.78) - 500);
  if (fjord < 900) h -= (1 - fjord / 900) * 150;
  for (const pad of PADS) {
    const pd = Math.hypot(x - pad.x, z - pad.z);
    if (pd < pad.radius) {
      // Flat apron around the strip itself, blending out to the hills.
      const t = smooth(Math.max(0, Math.min(1, (pd / pad.radius - 0.55) / 0.45)));
      h = pad.height + (h - pad.height) * t;
    }
  }
  return h;
}

/** Surface colour for a terrain facet, before fog and light tint. */
export function surfaceColour(h, slope, x, z, sky) {
  const jitter = (hash2(Math.floor(x / 300), Math.floor(z / 300)) - 0.5) * 9;
  let r, g, b;
  if (h < 1.5) { r = 196; g = 178; b = 138; }                    // shingle beach
  else if (h < 90) { r = 74; g = 118; b = 72; }                  // coastal grass
  else if (h < 260) { r = 52; g = 96; b = 62; }                  // pine forest
  else if (h < 480) { r = 96; g = 104; b = 88; }                 // moor
  else if (h < 700) { r = 112; g = 108; b = 112; }               // rock
  else { r = 226; g = 232; b = 240; }                            // snow
  if (slope > 0.55 && h > 60) { r = 104; g = 98; b = 102; }      // cliff face
  const light = sky.ambient * (0.82 + Math.min(0.5, h / 1400));
  return [clamp255((r + jitter) * light + 18), clamp255((g + jitter) * light + 16),
    clamp255((b + jitter) * light + 26)];
}

function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }

// --- Settlements -----------------------------------------------------------
// Three townships of lit houses near the strips. Deterministic scatter;
// the renderer draws them as small glowing blocks, the minimap as dots.
export const TOWNS = [
  { x: -2250, z: 2050, name: 'Port Sable' },
  { x: 2550, z: -1950, name: 'Gullhaven' },
  { x: 300, z: -300, name: 'Kettlemoor' },
  { x: -2900, z: -2300, name: 'Veyra' },
];

const houses = [];
for (const town of TOWNS) {
  for (let i = 0; i < 90; i++) {
    const a = hash2(i * 7 + town.x, town.z) * Math.PI * 2;
    const r = 60 + hash2(i * 13, town.x + i) * 420;
    const x = town.x + Math.cos(a) * r;
    const z = town.z + Math.sin(a) * r * 0.7;
    const h = groundHeight(x, z);
    if (h < 2 || h > 240) continue;
    houses.push({ x, z, h, w: 14 + hash2(i, 99) * 16, tall: 9 + hash2(i, 7) * 15,
      warm: hash2(i, 31) });
  }
}
export function townHouses() { return houses; }

// Pine forest billboards, hashed so the same trees stand every flight.
export function treeAt(ix, iz) {
  const x = ix * 170 + hash2(ix, iz) * 120;
  const z = iz * 170 + hash2(iz, ix + 40) * 120;
  const h = groundHeight(x, z);
  if (h < 6 || h > 300) return null;
  if (hash2(ix * 3, iz * 5) < 0.45) return null;
  return { x, z, h, size: 16 + hash2(ix, iz * 9) * 14 };
}
