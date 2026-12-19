// Screenshot scenes behind ?shot=cover|dawn|night|approach. Each one puts
// the real flight model into a genuine mid-mission state — same physics
// fields, same renderer, same HUD — and holds it there, so the frame is
// exactly what a player sees at that moment of the route.
import { PHASE } from './flight.js';

/** Stage `flight` for the named scene; returns the screen to show. */
export function stageShot(name, flight) {
  switch (name) {
    case 'dawn': {
      flight.reset(0);
      const home = flight.home;
      flight.x = home.x + home.dx * 150;
      flight.z = home.z + home.dz * 150;
      flight.alt = home.height + 36;
      flight.heading = home.heading + 0.06;
      flight.pitch = 0.16;
      flight.bank = -0.18;
      flight.speed = 49;
      flight.throttle = 0.92;
      flight.flaps = 1;
      flight.verticalSpeed = 8.5;
      flight.groundRoll = false;
      flight.phase = PHASE.FLYING;
      flight.elapsed = 14;
      flight.fuel = 0.97;
      flight.say('Airborne. Follow the gold ring.', 99);
      return 'flying';
    }
    case 'night': {
      flight.reset(2);
      const [rx, rz, rAlt] = flight.route.rings[4];
      const [px, pz] = flight.route.rings[3];
      const course = Math.hypot(rx - px, rz - pz);
      flight.ringIndex = 4;
      flight.x = rx - ((rx - px) / course) * 680;
      flight.z = rz - ((rz - pz) / course) * 680;
      flight.alt = rAlt + 24;
      flight.heading = Math.atan2(rx - flight.x, rz - flight.z);
      flight.pitch = 0.05;
      flight.bank = 0.38;
      flight.speed = 71;
      flight.throttle = 0.78;
      flight.verticalSpeed = 2.4;
      flight.groundRoll = false;
      flight.phase = PHASE.FLYING;
      flight.elapsed = 128;
      flight.fuel = 0.58;
      flight.score = 3650;
      flight.say('Ring 4 threaded · +920 · dead centre!', 99);
      return 'flying';
    }
    case 'approach': {
      flight.reset(0);
      const dest = flight.dest;
      flight.ringIndex = flight.route.rings.length;
      flight.x = dest.x - dest.dx * 640;
      flight.z = dest.z - dest.dz * 640;
      flight.alt = dest.height + 54;
      flight.heading = dest.heading;
      flight.pitch = -0.07;
      flight.bank = 0.05;
      flight.speed = 43;
      flight.throttle = 0.34;
      flight.flaps = 2;
      flight.verticalSpeed = -3.4;
      flight.groundRoll = false;
      flight.phase = PHASE.FLYING;
      flight.elapsed = 141;
      flight.fuel = 0.41;
      flight.score = 5120;
      flight.say('Course clear — land at the destination strip.', 99);
      return 'flying';
    }
    case 'cover':
    default: {
      // Dusk over the townships, banked onto the third ring of Ember Run.
      flight.reset(1);
      const [rx, rz, rAlt] = flight.route.rings[2];
      flight.ringIndex = 2;
      flight.x = rx - 430;
      flight.z = rz - 400;
      flight.alt = rAlt - 12;
      flight.heading = Math.atan2(rx - flight.x, rz - flight.z) + 0.05;
      flight.pitch = 0.09;
      flight.bank = -0.40;
      flight.speed = 68;
      flight.throttle = 0.82;
      flight.verticalSpeed = 4.2;
      flight.groundRoll = false;
      flight.phase = PHASE.FLYING;
      flight.elapsed = 74;
      flight.fuel = 0.76;
      flight.score = 1840;
      flight.say('Ring 2 threaded · +860', 99);
      return 'flying';
    }
  }
}
