// Synthesised sound, no audio files: a puttering prop engine whose pitch
// follows the throttle, wind rush with speed, a chime for each ring, a
// stall warble and soft thuds for touchdown and worse. Starts on the first
// user gesture, as browsers require; M mutes.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, amplitude-chopped by an
    // LFO so it putters like a flat-four at idle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const chop = ctx.createOscillator();
    chop.type = 'sine';
    this.chopGain = ctx.createGain();
    this.chopGain.gain.value = 0;
    chop.connect(this.chopGain);
    this.chopGain.connect(this.engineGain.gain);
    this.chop = chop;
    this.engineOsc.connect(engineFilter);
    this.engineOsc2.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
    chop.start();

    // Wind: filtered noise, gain follows airspeed.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const windSource = ctx.createBufferSource();
    windSource.buffer = noise;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSource.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }

  /** Continuous engine and wind, called every frame while flying. */
  update(flight) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 26 + flight.throttle * 74;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
    this.chop.frequency.setTargetAtTime(rpm * 0.5, t, 0.08);
    const level = 0.028 + flight.throttle * 0.075;
    this.engineGain.gain.setTargetAtTime(level, t, 0.1);
    this.chopGain.gain.setTargetAtTime(level * 0.55, t, 0.1);
    this.windGain.gain.setTargetAtTime(
      Math.min(0.11, Math.pow(flight.speed / 92, 2) * 0.11), t, 0.15);
  }

  tone(freq, seconds, type = 'sine', gain = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  thud(strength = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(strength, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  }

  /** One-shot cues for simulation events. */
  event(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'liftoff':
        this.tone(392, 0.22, 'triangle', 0.12);
        this.tone(587, 0.3, 'triangle', 0.12, 0.1);
        break;
      case 'ring':
        this.tone(880, 0.34, 'sine', 0.18);
        this.tone(1318, 0.42, 'sine', 0.14, 0.07);
        break;
      case 'ring-centre':
        [880, 1174, 1568, 2093].forEach((f, i) =>
          this.tone(f, 0.4, 'sine', 0.16, i * 0.07));
        break;
      case 'ring-miss':
        this.tone(330, 0.25, 'triangle', 0.1, 0, 262);
        break;
      case 'flap':
        this.tone(196, 0.12, 'square', 0.05);
        break;
      case 'touchdown':
        this.thud(0.32);
        break;
      case 'landed':
        this.thud(0.3);
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone(f, 0.55, 'triangle', 0.15, 0.12 + i * 0.13));
        break;
      case 'crash':
        this.thud(0.85);
        this.tone(140, 0.7, 'sawtooth', 0.14, 0, 46);
        break;
      case 'fuel-out':
        this.tone(740, 0.2, 'square', 0.08);
        this.tone(740, 0.2, 'square', 0.08, 0.28);
        break;
      default:
        break;
    }
  }

  stallWarning(active, time) {
    if (!this.ctx || !active) return;
    if (Math.floor(time * 2.6) !== this.lastStallBeep) {
      this.lastStallBeep = Math.floor(time * 2.6);
      this.tone(1180, 0.13, 'square', 0.055);
    }
  }
}
