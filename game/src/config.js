// Aurora Courier — shared constants, the three mail routes and their light.
// You fly a little courier plane between island airstrips at the edge of the
// polar night: lift off, thread the glowing route rings in order, then put
// the mail down gently on the far runway before the fuel runs out.

export const WORLD = {
  size: 12000,          // metres across the island chain
  seaLevel: 0,
  ceiling: 1600,        // soft service ceiling, metres
  gravity: 9.81,
};

export const PLANE = {
  maxSpeed: 92,         // m/s, about 180 knots
  stallSpeed: 24,
  rotateSpeed: 34,      // lift-off speed
  maxBank: 1.15,        // radians
  maxPitch: 0.62,
  turnRate: 0.55,       // rad/s at full bank, scaled by speed
  climbRate: 26,        // m/s at full pitch and speed
  fuelSeconds: 420,     // full tank at cruise throttle
};

// Each route: a home strip, a destination strip, an ordered ring course and
// a time of day. Ring positions are [x, z, altitude] in world metres; the
// course is flown in order, then the destination runway opens for landing.
export const ROUTES = [
  {
    id: 'dawn-post',
    name: 'Route 1 · Dawn Post',
    brief: 'First light over the fjord. Six easy rings to Gullhaven strip.',
    sky: 'dawn',
    home: { x: -2600, z: 2400, heading: 0.5 },
    dest: { x: 2900, z: -2300, heading: 0.5 },
    rings: [
      [-1500, 1500, 320], [-300, 700, 430], [800, 100, 520],
      [1700, -600, 460], [2400, -1300, 340], [2850, -1950, 230],
    ],
    ringRadius: 85,
    parSeconds: 150,
  },
  {
    id: 'ember-run',
    name: 'Route 2 · Ember Run',
    brief: 'Dusk over the lit townships. Eight rings, tighter turns.',
    sky: 'dusk',
    home: { x: 3200, z: 2800, heading: -2.2 },
    dest: { x: -3100, z: -2600, heading: -2.2 },
    rings: [
      [2300, 1900, 380], [1300, 1500, 560], [400, 600, 640],
      [-500, 900, 520], [-1300, 100, 600], [-1900, -800, 480],
      [-2500, -1600, 360], [-3000, -2250, 240],
    ],
    ringRadius: 72,
    parSeconds: 190,
  },
  {
    id: 'aurora-mail',
    name: 'Route 3 · Aurora Mail',
    brief: 'Full polar night under the aurora. Ten rings, thin fuel margin.',
    sky: 'night',
    home: { x: -3400, z: -300, heading: 1.35 },
    dest: { x: 3400, z: 600, heading: 1.35 },
    rings: [
      [-2400, 500, 520], [-1500, 1300, 720], [-500, 900, 860],
      [300, 1500, 780], [1100, 700, 900], [1700, 1400, 760],
      [2300, 600, 640], [2800, 1100, 500], [3200, 500, 360],
      [3380, 430, 250],
    ],
    ringRadius: 62,
    parSeconds: 240,
  },
];

// Sky palettes per time of day: gradient stops, fog, sun/moon and light tint
// the terrain shader blends toward.
export const SKIES = {
  dawn: {
    stops: [[0, '#1d2b52'], [0.42, '#4a5f96'], [0.68, '#c97e6d'], [0.85, '#f2b183'], [1, '#f7cf9e']],
    fog: [242, 177, 131], sunAzimuth: 0.9, sunElevation: 0.10,
    sunCore: '#fff3d6', sunGlow: 'rgba(255,183,120,0.55)',
    ambient: 0.72, stars: 0.25, aurora: 0.0, townLights: 0.55,
  },
  dusk: {
    stops: [[0, '#141c3d'], [0.4, '#3c3a6e'], [0.66, '#8a4f7d'], [0.85, '#e07a52'], [1, '#f4a261']],
    fog: [224, 122, 82], sunAzimuth: -2.4, sunElevation: 0.06,
    sunCore: '#ffe8c8', sunGlow: 'rgba(255,140,90,0.6)',
    ambient: 0.62, stars: 0.45, aurora: 0.25, townLights: 1.0,
  },
  night: {
    stops: [[0, '#030612'], [0.45, '#0a1430'], [0.75, '#12244a'], [1, '#1b3358']],
    fog: [27, 51, 88], sunAzimuth: 2.6, sunElevation: 0.42,
    sunCore: '#eef3ff', sunGlow: 'rgba(180,205,255,0.35)',
    ambient: 0.42, stars: 1.0, aurora: 1.0, townLights: 1.0,
  },
};

export const SCORE = {
  ringBase: 400,
  ringCentreBonus: 600,   // scaled by how close to the centre you pass
  landingBase: 1000,
  smoothLandingBonus: 800,
  fuelBonusPerPercent: 12,
  timeBonusPerSecond: 6,
};
