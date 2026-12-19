// Flight model and mission rules. Pure simulation: no canvas, no DOM, so
// the screenshot scenes can step the real rules forward off-screen.
import { PLANE, ROUTES, SCORE, WORLD } from './config.js';
import { clearPads, groundHeight, registerPad } from './terrain.js';

export const PHASE = {
  PARKED: 'parked',     // on the home strip, engine idling
  FLYING: 'flying',
  LANDED: 'landed',     // mission complete
  CRASHED: 'crashed',
  DITCHED: 'ditched',   // came down in the sea
};

const RUNWAY_LENGTH = 900;
const RUNWAY_WIDTH = 46;

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export { angleWrap };

/** Runway geometry for a strip definition: centre, ends, threshold height. */
export function runwayOf(strip) {
  const dx = Math.sin(strip.heading), dz = Math.cos(strip.heading);
  return {
    ...strip, dx, dz,
    length: RUNWAY_LENGTH, width: RUNWAY_WIDTH,
    height: Math.max(4, groundHeight(strip.x, strip.z)),
  };
}

/** Is (x,z) over this runway, and how far along/across it? */
export function runwayLocal(runway, x, z) {
  const rx = x - runway.x, rz = z - runway.z;
  return {
    along: rx * runway.dx + rz * runway.dz,
    across: rx * runway.dz - rz * runway.dx,
  };
}

export class Flight {
  constructor(routeIndex = 0) {
    this.reset(routeIndex);
  }

  reset(routeIndex) {
    this.routeIndex = routeIndex;
    this.route = ROUTES[routeIndex];
    clearPads();
    this.home = runwayOf(this.route.home);
    this.dest = runwayOf(this.route.dest);
    registerPad(this.home.x, this.home.z, 720, this.home.height);
    registerPad(this.dest.x, this.dest.z, 720, this.dest.height);
    // Re-read heights now the pads exist so the strips sit on their pads.
    this.home.height = groundHeight(this.home.x, this.home.z);
    this.dest.height = groundHeight(this.dest.x, this.dest.z);

    const start = -RUNWAY_LENGTH / 2 + 90;
    this.x = this.home.x + this.home.dx * start;
    this.z = this.home.z + this.home.dz * start;
    this.alt = this.home.height + 2;
    this.heading = this.home.heading;
    this.pitch = 0;
    this.bank = 0;
    this.speed = 0;
    this.throttle = 0;
    this.verticalSpeed = 0;
    this.fuel = 1;
    this.flaps = 0;          // 0 up, 1 take-off, 2 landing
    this.brake = false;
    this.phase = PHASE.PARKED;
    this.ringIndex = 0;
    this.ringsPassed = [];
    this.score = 0;
    this.elapsed = 0;
    this.message = 'Throttle up with Shift — lift off past 65 knots.';
    this.messageTimer = 6;
    this.events = [];
    this.crashReason = '';
    this.landingGrade = '';
    this.touchdownSink = 0;
    this.propAngle = 0;
    this.groundRoll = true;
  }

  get nextRing() {
    if (this.ringIndex >= this.route.rings.length) return null;
    const [x, z, alt] = this.route.rings[this.ringIndex];
    return { x, z, alt, radius: this.route.ringRadius, index: this.ringIndex };
  }

  /** Distance and bearing to the current objective (ring or destination). */
  objective() {
    const ring = this.nextRing;
    const tx = ring ? ring.x : this.dest.x;
    const tz = ring ? ring.z : this.dest.z;
    const tAlt = ring ? ring.alt : this.dest.height;
    const dx = tx - this.x, dz = tz - this.z;
    return {
      x: tx, z: tz, alt: tAlt,
      distance: Math.hypot(dx, dz),
      bearing: Math.atan2(dx, dz),
      isRunway: !ring,
    };
  }

  say(text, seconds = 4) {
    this.message = text;
    this.messageTimer = seconds;
  }

  /**
   * One simulation step. input: {pitch, roll, throttleDelta, brake,
   * flapToggle} with pitch/roll in -1..1 (positive pitch = nose up).
   */
  step(dt, input) {
    this.events.length = 0;
    if (this.phase === PHASE.LANDED || this.phase === PHASE.CRASHED
      || this.phase === PHASE.DITCHED) return;
    this.propAngle += dt * (6 + this.throttle * 90);
    if (this.messageTimer > 0) this.messageTimer -= dt;

    this.throttle = clamp(this.throttle + (input.throttleDelta || 0) * dt, 0, 1);
    if (input.flapToggle) {
      this.flaps = (this.flaps + 1) % 3;
      this.say(['Flaps up.', 'Take-off flaps.', 'Landing flaps.'][this.flaps], 2);
      this.events.push('flap');
    }
    this.brake = !!input.brake;

    const airborne = !this.groundRoll;
    if (airborne) this.elapsed += dt;

    // --- Attitude -------------------------------------------------------
    const authority = clamp(this.speed / 45, 0.25, 1);
    const targetBank = clamp(input.roll || 0, -1, 1) * PLANE.maxBank;
    this.bank += (targetBank - this.bank) * Math.min(1, dt * 3.2);
    if (airborne) {
      const targetPitch = clamp(input.pitch || 0, -1, 1) * PLANE.maxPitch;
      this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 2.4);
      const turn = Math.sin(this.bank) * PLANE.turnRate * authority;
      this.heading = angleWrap(this.heading + turn * dt);
    } else {
      this.pitch += (0 - this.pitch) * Math.min(1, dt * 4);
      this.bank += (0 - this.bank) * Math.min(1, dt * 4);
      // Nose-wheel steering while rolling.
      this.heading = angleWrap(this.heading
        + clamp(input.roll || 0, -1, 1) * 0.22 * dt * clamp(this.speed / 20, 0, 1));
    }

    // --- Speed ----------------------------------------------------------
    const flapDrag = this.flaps * 0.05;
    const thrust = this.throttle * 9.8;
    const drag = 0.00125 * this.speed * this.speed * (1 + flapDrag * 4)
      + Math.max(0, this.pitch) * 6.5
      + (this.groundRoll ? 1.1 : 0)
      + (this.brake && this.groundRoll ? 9 : 0);
    const gravityAlong = airborne ? -Math.sin(this.pitch) * WORLD.gravity * 0.85 : 0;
    this.speed = Math.max(0, this.speed + (thrust - drag + gravityAlong) * dt);
    if (this.fuel <= 0) this.throttle = Math.max(0, this.throttle - dt * 0.5);

    // --- Vertical -------------------------------------------------------
    const liftSpeed = PLANE.stallSpeed - this.flaps * 3.5;
    const stalled = airborne && this.speed < liftSpeed;
    if (airborne) {
      const climb = Math.sin(this.pitch) * this.speed * 0.92
        + (this.speed - 52) * 0.06
        - (stalled ? 9 : 0);
      this.verticalSpeed += (climb - this.verticalSpeed) * Math.min(1, dt * 1.8);
      this.alt += this.verticalSpeed * dt;
      if (this.alt > WORLD.ceiling) {
        this.alt = WORLD.ceiling;
        this.verticalSpeed = Math.min(0, this.verticalSpeed);
      }
    } else {
      this.verticalSpeed = 0;
      // Rotate: enough speed and a pull lifts the wheels off the gravel.
      if (this.speed > PLANE.rotateSpeed - this.flaps * 3 && (input.pitch || 0) > 0.25) {
        this.groundRoll = false;
        this.phase = PHASE.FLYING;
        this.verticalSpeed = 3.5;
        this.alt += 1.5;
        this.say('Airborne. Follow the gold ring.', 4);
        this.events.push('liftoff');
      }
    }
    this.stalled = stalled;

    // --- Position -------------------------------------------------------
    const vx = Math.sin(this.heading) * this.speed;
    const vz = Math.cos(this.heading) * this.speed;
    const prevX = this.x, prevZ = this.z, prevAlt = this.alt;
    this.x += vx * dt;
    this.z += vz * dt;
    // Soft world edge: a gentle headwind turns you back to the islands.
    const edge = Math.hypot(this.x, this.z);
    if (edge > WORLD.size / 2) {
      this.x *= (WORLD.size / 2) / edge;
      this.z *= (WORLD.size / 2) / edge;
      this.say('Open sea that way — turn back to the islands.', 3);
    }

    // --- Fuel -----------------------------------------------------------
    if (this.throttle > 0.02) {
      this.fuel = Math.max(0, this.fuel
        - dt * (0.25 + this.throttle * 1.15) / PLANE.fuelSeconds * 1.35);
      if (this.fuel === 0 && !this.fuelWarned) {
        this.fuelWarned = true;
        this.say('Fuel exhausted — glide her home.', 6);
        this.events.push('fuel-out');
      }
    }

    if (airborne) {
      this.checkRing(prevX, prevZ, prevAlt);
      this.checkGround();
    } else if (this.speed > 4) {
      // Rolling off the strip onto rough ground at speed ends the flight.
      const local = runwayLocal(this.home, this.x, this.z);
      const onStrip = Math.abs(local.along) < RUNWAY_LENGTH / 2 + 60
        && Math.abs(local.across) < RUNWAY_WIDTH;
      if (!onStrip && this.speed > 26) {
        this.crash('You ran off the strip into the rough.');
      } else if (!onStrip) {
        this.speed = Math.max(0, this.speed - dt * 14);
      }
    }
  }

  checkRing(prevX, prevZ, prevAlt) {
    const ring = this.nextRing;
    if (!ring) return;
    // The ring faces along the course: its plane is perpendicular to the
    // line from the previous objective to this ring.
    const prev = this.ringIndex === 0
      ? { x: this.home.x, z: this.home.z }
      : { x: this.route.rings[this.ringIndex - 1][0], z: this.route.rings[this.ringIndex - 1][1] };
    let nx = ring.x - prev.x, nz = ring.z - prev.z;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const before = (prevX - ring.x) * nx + (prevZ - ring.z) * nz;
    const after = (this.x - ring.x) * nx + (this.z - ring.z) * nz;
    if (before < 0 && after >= 0) {
      // Where the flight path pierced the ring plane.
      const t = before / (before - after || 1);
      const px = prevX + (this.x - prevX) * t;
      const pz = prevZ + (this.z - prevZ) * t;
      const pAlt = prevAlt + (this.alt - prevAlt) * t;
      const off = Math.hypot(px - ring.x, pz - ring.z, pAlt - ring.alt);
      if (off <= ring.radius) {
        const centre = 1 - off / ring.radius;
        const gained = SCORE.ringBase + Math.round(SCORE.ringCentreBonus * centre);
        this.score += gained;
        this.ringsPassed.push({ index: ring.index, off, gained });
        this.ringIndex += 1;
        this.events.push(centre > 0.72 ? 'ring-centre' : 'ring');
        if (this.nextRing) {
          this.say(`Ring ${ring.index + 1} threaded · +${gained}`
            + (centre > 0.72 ? ' · dead centre!' : ''), 3.5);
        } else {
          this.say('Course clear — land at the destination strip.', 6);
        }
      } else if (off <= ring.radius * 1.7) {
        this.say('Just outside the ring — circle back through it.', 3.5);
        this.events.push('ring-miss');
      }
    }
  }

  checkGround() {
    const ground = groundHeight(this.x, this.z);
    const surface = Math.max(ground, WORLD.seaLevel);
    if (this.alt > surface + 2) return;
    const sink = -this.verticalSpeed;
    const dest = runwayLocal(this.dest, this.x, this.z);
    const home = runwayLocal(this.home, this.x, this.z);
    const onDest = Math.abs(dest.along) < RUNWAY_LENGTH / 2
      && Math.abs(dest.across) < RUNWAY_WIDTH / 2;
    const onHome = Math.abs(home.along) < RUNWAY_LENGTH / 2
      && Math.abs(home.across) < RUNWAY_WIDTH / 2;
    const aligned = Math.abs(angleWrap(this.heading - this.dest.heading)) < 0.35
      || Math.abs(angleWrap(this.heading - this.dest.heading - Math.PI)) < 0.35;

    if (ground < WORLD.seaLevel - 2 && !onDest && !onHome) {
      this.phase = PHASE.DITCHED;
      this.crashReason = sink > 7
        ? 'You hit the sea hard. The mail is soaked.'
        : 'A gentle ditching — the mail floats, mostly.';
      this.events.push('crash');
      return;
    }
    if ((onDest || onHome) && sink < 6.5 && Math.abs(this.bank) < 0.4) {
      // Touchdown: roll out, then grade it.
      this.groundRoll = true;
      this.alt = surface + 2;
      this.touchdownSink = sink;
      this.pitch = 0;
      this.bank = 0;
      if (onDest && !this.nextRing && aligned) {
        this.phase = PHASE.LANDED;
        const smooth = clamp(1 - sink / 6.5, 0, 1);
        this.landingGrade = sink < 1.6 ? 'Silk — the mail never woke up.'
          : sink < 3.2 ? 'Firm and tidy.'
            : sink < 5 ? 'A thump, but she held together.' : 'Heavy arrival. Check the gear.';
        const timeBonus = Math.max(0, this.route.parSeconds - this.elapsed)
          * SCORE.timeBonusPerSecond;
        this.score += SCORE.landingBase
          + Math.round(SCORE.smoothLandingBonus * smooth)
          + Math.round(this.fuel * 100 * SCORE.fuelBonusPerPercent)
          + Math.round(timeBonus);
        this.events.push('landed');
      } else {
        this.phase = PHASE.FLYING;
        this.say(onDest && this.nextRing
          ? 'Too soon — the rings come first. Take off again.'
          : 'Touch-and-go. Throttle up to climb away.', 4);
        this.events.push('touchdown');
      }
      return;
    }
    this.crash(sink > 8
      ? 'You flew into the ground. The aurora keeps the mail tonight.'
      : 'Rough ground, no strip — the gear folded.');
  }

  crash(reason) {
    this.phase = PHASE.CRASHED;
    this.crashReason = reason;
    this.events.push('crash');
  }

  /** Warnings for the HUD, most urgent first. */
  warnings() {
    const out = [];
    if (this.stalled) out.push('STALL');
    const ground = Math.max(groundHeight(this.x, this.z), 0);
    if (!this.groundRoll && this.alt - ground < 90 && this.verticalSpeed < -4) {
      out.push('TERRAIN');
    }
    if (this.fuel < 0.16 && this.fuel > 0) out.push('LOW FUEL');
    if (this.fuel <= 0) out.push('NO FUEL');
    return out;
  }
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
