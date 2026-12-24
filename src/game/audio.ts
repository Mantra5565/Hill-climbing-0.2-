/** Everything is synthesised with Web Audio, so there are no sound files to load. */
class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engine: { a: OscillatorNode; b: OscillatorNode; lfo: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
  private noise!: AudioBuffer;
  private coinStep = 0;
  private lastCoin = 0;
  muted = false;

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }

  startEngine() {
    if (!this.ctx || this.engine) return;
    const c = this.ctx;
    const a = c.createOscillator();
    const b = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    a.type = "sawtooth";
    b.type = "square";
    lfo.type = "square";
    lfoGain.gain.value = 0.035;
    filter.type = "lowpass";
    filter.Q.value = 3;
    gain.gain.value = 0;
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    a.start();
    b.start();
    lfo.start();
    this.engine = { a, b, lfo, filter, gain };
  }

  updateEngine(rpm: number, throttle: number, pitch: number, running: boolean) {
    if (!this.engine || !this.ctx) return;
    const t = this.ctx.currentTime;
    const f = (34 + rpm * 125) * pitch;
    const e = this.engine;
    e.a.frequency.setTargetAtTime(f, t, 0.03);
    e.b.frequency.setTargetAtTime(f * 0.503, t, 0.03);
    e.lfo.frequency.setTargetAtTime(f * 0.25, t, 0.03);
    e.filter.frequency.setTargetAtTime(260 + rpm * 900 + throttle * 700, t, 0.04);
    e.gain.gain.setTargetAtTime(running ? 0.07 + throttle * 0.1 : 0, t, 0.06);
  }

  stopEngine() {
    if (!this.engine || !this.ctx) return;
    const e = this.engine;
    this.engine = null;
    const t = this.ctx.currentTime;
    e.gain.gain.cancelScheduledValues(t);
    e.gain.gain.setTargetAtTime(0, t, 0.05);
    for (const o of [e.a, e.b, e.lfo]) o.stop(t + 0.3);
  }

  private tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = "sine", to = freq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private burst(len: number, vol: number, cutoff: number, at = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + len);
  }

  coin() {
    const now = performance.now();
    this.coinStep = now - this.lastCoin < 350 ? Math.min(8, this.coinStep + 1) : 0;
    this.lastCoin = now;
    const f = 990 * Math.pow(2, this.coinStep / 12);
    this.tone(f, 0, 0.07, 0.12, "square");
    this.tone(f * 1.335, 0.06, 0.16, 0.12, "square");
  }
  fuel() {
    [330, 440, 554, 740].forEach((f, i) => this.tone(f, i * 0.07, 0.16, 0.22, "triangle"));
  }
  bonus() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.065, 0.2, 0.2, "triangle"));
  }
  land(force: number) {
    const v = Math.min(1, force / 12);
    this.burst(0.18, 0.5 * v, 420);
    this.tone(110, 0, 0.16, 0.4 * v, "sine", 45);
  }
  crash() {
    this.burst(0.5, 0.9, 1400);
    this.tone(150, 0, 0.35, 0.6, "sawtooth", 40);
    this.burst(0.05, 0.9, 6000, 0.05);
    this.tone(420, 0.3, 0.6, 0.16, "triangle", 110);
  }
  empty() {
    this.tone(220, 0, 0.3, 0.25, "sawtooth", 120);
    this.tone(150, 0.3, 0.5, 0.25, "sawtooth", 55);
  }
  lowFuel() {
    this.tone(880, 0, 0.09, 0.12, "square");
  }
  click() {
    this.tone(520, 0, 0.05, 0.16, "square", 340);
  }
  buy() {
    this.burst(0.08, 0.3, 5000);
    [784, 988, 1319].forEach((f, i) => this.tone(f, 0.05 + i * 0.06, 0.18, 0.18, "square"));
  }
  deny() {
    this.tone(170, 0, 0.14, 0.25, "square", 130);
  }
}

export const sound = new Sound();
