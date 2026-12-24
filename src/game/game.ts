import { sound } from "./audio";
import { levelEnd, stageById, vehicleById, type Levels } from "./config";
import { drawVehicle, EXHAUST, INK, type Pose } from "./drawVehicle";
import {
  DISPLAY,
  drawBackdrop,
  drawCoin,
  drawFuelCan,
  drawGround,
  drawPickups,
  drawProps,
  drawWeather,
  label,
  worldTransform,
  type View,
} from "./drawWorld";
import { Sim, STEP, type EndReason, type Input } from "./sim";

export interface RunResult {
  reason: EndReason;
  distance: number;
  coins: number;
  flips: number;
  bestAir: number;
  record: boolean;
  photo: string | null;
}

export interface Loadout {
  vehicle: string;
  stage: string;
  levels: Levels;
  best: number;
  bank: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  life: number;
  max: number;
  color: string;
  gravity: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  sum?: number;
}

interface Banner {
  title: string;
  bonus: string;
  age: number;
}

const ENGINE_PITCH: Record<string, number> = { jeep: 1, bike: 1.7, monster: 0.72, rally: 1.35, rover: 2.1 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Game {
  input: Input = { gas: false, brake: false };
  paused = false;
  /** CSS pixels at the bottom covered by the garage panel. */
  panelHeight = 0;
  onOver: (r: RunResult) => void = () => {};
  sim!: Sim;

  private readonly c: CanvasRenderingContext2D;
  private mode: "garage" | "play" = "garage";
  private load!: Loadout;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private t = 0;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private cam = { x: 0, y: 0, zoom: 1, fx: 0.5, fy: 0.5 };
  private snap = true;
  private shake = 0;
  private crashAge = -1;
  private photo: string | null = null;
  private reported = false;
  private fuelBeep = 0;
  private smoke = 0;
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private banners: Banner[] = [];
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly observer: ResizeObserver;

  constructor(private readonly canvas: HTMLCanvasElement, load: Loadout) {
    this.c = canvas.getContext("2d")!;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.garage(load);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    sound.stopEngine();
  }

  private resize() {
    this.w = Math.max(1, this.canvas.clientWidth);
    this.h = Math.max(1, this.canvas.clientHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.snap = true;
  }

  private reset(load: Loadout) {
    this.load = load;
    this.sim = new Sim(vehicleById(load.vehicle), stageById(load.stage), load.levels);
    this.particles = [];
    this.floats = [];
    this.banners = [];
    this.acc = 0;
    this.shake = 0;
    this.crashAge = -1;
    this.photo = null;
    this.reported = false;
    this.paused = false;
    this.input = { gas: false, brake: false };
  }

  garage(load: Loadout) {
    sound.stopEngine();
    // Returning from a run: jump the camera home instead of panning across the map.
    if (this.sim && this.sim.distance > 15) this.snap = true;
    this.mode = "garage";
    this.reset(load);
  }

  start(load: Loadout) {
    if (this.sim && this.sim.distance > 15) this.snap = true;
    this.mode = "play";
    this.reset(load);
    sound.startEngine();
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.input = { gas: false, brake: false };
    if (p) sound.updateEngine(0, 0, 1, false);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    if (!this.paused) {
      this.t += real;
      const slow = this.crashAge >= 0 && this.crashAge < 0.7 && !this.calm ? 0.35 : 1;
      if (this.crashAge >= 0) this.crashAge += real;
      const dt = real * slow;
      this.acc += dt;
      while (this.acc >= STEP) {
        this.sim.step(this.input);
        this.acc -= STEP;
      }
      this.handleEvents();
      this.effects(dt);
      if (this.mode === "play") this.playUpdate(real);
    }
    this.camera(real);
    this.render();
  };

  private playUpdate(dt: number) {
    const s = this.sim;
    sound.updateEngine(s.rpm, s.throttle, ENGINE_PITCH[this.load.vehicle] ?? 1, !s.dead && s.fuel > 0);
    if (s.fuel < 0.25 && s.fuel > 0 && !s.dead) {
      this.fuelBeep -= dt;
      if (this.fuelBeep <= 0) {
        this.fuelBeep = 0.9;
        sound.lowFuel();
      }
    }
    if (s.over && !this.reported) {
      this.reported = true;
      if (!this.photo) this.photo = this.takePhoto();
      sound.stopEngine();
      this.onOver({
        reason: s.over,
        distance: Math.floor(s.distance),
        coins: s.coins,
        flips: s.flips,
        bestAir: s.bestAir,
        record: Math.floor(s.distance) > this.load.best,
        photo: this.photo,
      });
    }
  }

  private handleEvents() {
    const s = this.sim;
    const pos = s.chassis.getPosition();
    const events = s.events;
    s.events = [];
    if (this.mode !== "play") return;
    for (const e of events) {
      switch (e.type) {
        case "coin":
          sound.coin();
          this.coinFloat(e.x, e.y, e.value);
          for (let i = 0; i < 4; i++) this.puff(e.x, e.y, (Math.random() - 0.5) * 4, Math.random() * 3, 0.07, "#ffe98a", 0.35, 4);
          break;
        case "fuel":
          sound.fuel();
          this.floats.push({ x: e.x, y: e.y, text: "FUEL", color: "#ff8d78", age: 0 });
          break;
        case "land":
          sound.land(e.force);
          if (e.force > 6 && !this.calm) this.shake = Math.min(0.28, e.force * 0.016);
          for (const w of s.wheels) {
            const p = w.body.getPosition();
            for (let i = 0; i < Math.min(9, e.force); i++)
              this.puff(p.x, p.y - w.r, (Math.random() - 0.5) * 5, Math.random() * 2.2, 0.12, s.stage.look.dust, 0.6, 2);
          }
          break;
        case "air":
          this.banner(`Air time ${e.seconds.toFixed(1)}s`, e.bonus);
          break;
        case "flip":
          this.banner(e.back ? "Backflip!" : "Frontflip!", e.bonus);
          break;
        case "neckflip":
          this.banner("Neck flip!", e.bonus);
          break;
        case "level":
          this.banner(`Level ${e.level}`, e.bonus);
          break;
        case "crash":
          sound.crash();
          this.crashAge = 0;
          if (!this.calm) this.shake = 0.35;
          for (let i = 0; i < 14; i++)
            this.puff(pos.x, pos.y, (Math.random() - 0.5) * 8, Math.random() * 6, 0.12, s.stage.look.dust, 0.8, 7);
          break;
        case "empty":
          sound.empty();
          this.banners.push({ title: "Out of fuel", bonus: "", age: 0 });
          break;
      }
    }
  }

  /** Coins grabbed in quick succession share one running total. */
  private coinFloat(x: number, y: number, value: number) {
    const f = this.floats[this.floats.length - 1];
    if (f?.sum && f.age < 0.3) {
      f.sum += value;
      Object.assign(f, { x, y, text: `+${f.sum}`, age: 0 });
    } else {
      this.floats.push({ x, y, text: `+${value}`, color: value >= 500 ? "#9be6ff" : "#ffe15a", age: 0, sum: value });
    }
  }

  private banner(title: string, bonus: number) {
    sound.bonus();
    this.banners.push({ title, bonus: `+${bonus.toLocaleString("en-US")}`, age: 0 });
    if (this.banners.length > 3) this.banners.shift();
  }

  private puff(x: number, y: number, vx: number, vy: number, r: number, color: string, life: number, gravity: number, grow = 0.4) {
    if (this.particles.length > 220) return;
    this.particles.push({ x, y, vx, vy, r, color, life, max: life, gravity, grow });
  }

  private effects(dt: number) {
    const s = this.sim;
    for (const w of s.wheels) {
      if (w.contacts > 0 && w.slip > 2.5 && Math.random() < Math.min(0.6, w.slip * 0.045)) {
        const p = w.body.getPosition();
        const dir = -Math.sign(w.body.getAngularVelocity()) || 1;
        this.puff(p.x - dir * 0.1, p.y - w.r * 0.95, -dir * (1.5 + Math.random() * 3.5), 0.8 + Math.random() * 2.6, 0.06 + Math.random() * 0.08, s.stage.look.dust, 0.65, 7, 0.25);
      }
    }
    if (this.mode === "play" && !s.dead && s.fuel > 0) {
      this.smoke -= dt * (0.6 + s.throttle * 1.6);
      if (this.smoke <= 0) {
        this.smoke = 0.09;
        const [ex, ey] = EXHAUST[s.vehicle.id];
        const p = s.chassis.getWorldPoint({ x: ex, y: -ey });
        const v = s.chassis.getLinearVelocity();
        this.puff(p.x, p.y, v.x * 0.35 - 0.7, v.y * 0.3 + 0.5, 0.07, s.throttle > 0.5 ? "#4d4a4a" : "#a9a6a2", 0.6, -1.2, 0.5);
      }
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.grow * dt;
      const g = s.terrain.heightAt(p.x);
      if (p.y < g && p.gravity > 0) {
        p.y = g;
        p.vy *= -0.25;
        p.vx *= 0.7;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) f.age += dt;
    this.floats = this.floats.filter((f) => f.age < 0.8);
    // Banners queue: only the first one ages.
    if (this.banners[0]) {
      this.banners[0].age += dt * (this.banners.length > 1 ? 2 : 1);
      if (this.banners[0].age > 1.6) this.banners.shift();
    }
  }

  private camera(dt: number) {
    const s = this.sim;
    const p = s.chassis.getPosition();
    const v = s.chassis.getLinearVelocity();
    const play = this.mode === "play";
    const altitude = p.y - s.terrain.heightAt(p.x);
    const open = this.h - this.panelHeight;
    const target = play
      ? {
          x: p.x + clamp(v.x, -4, 25) * 0.1,
          y: p.y - 0.4 - clamp(altitude - 2, 0, 6) * 0.25,
          zoom: clamp(1 - clamp(Math.abs(v.x) - 7, 0, 25) * 0.011 - clamp(altitude - 2, 0, 12) * 0.022, 0.62, 1),
          fx: this.w > this.h ? 0.36 : 0.32,
          fy: 0.52,
        }
      : { x: p.x + 0.1, y: p.y, zoom: clamp(open / 330, 0.85, 1.35), fx: 0.5, fy: (open * 0.68) / this.h };
    const k = (rate: number) => (this.snap ? 1 : 1 - Math.exp(-rate * dt));
    const c = this.cam;
    c.x += (target.x - c.x) * k(play ? 9 : 6);
    c.y += (target.y - c.y) * k(play ? 7 : 6);
    c.zoom += (target.zoom - c.zoom) * k(2.2);
    c.fx += (target.fx - c.fx) * k(3.5);
    c.fy += (target.fy - c.fy) * k(3.5);
    this.snap = false;
    this.shake = Math.max(0, this.shake - dt * 0.9);
  }

  private view(): View {
    const { w, h } = this;
    const base = Math.max(w / 24, Math.min(w / 11, h / 12));
    const jx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const jy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    return {
      w,
      h,
      dpr: this.dpr,
      t: this.t,
      x: this.cam.x + jx,
      y: this.cam.y + jy,
      ox: w * this.cam.fx,
      oy: h * this.cam.fy,
      scale: base * this.cam.zoom,
    };
  }

  private pose(): Pose {
    const s = this.sim;
    const a0 = s.chassis.getAngle();
    const local = (b: typeof s.chassis) => {
      const l = s.chassis.getLocalPoint(b.getPosition());
      return { x: l.x, y: -l.y, a: a0 - b.getAngle() };
    };
    return { wheels: s.wheels.map((w) => local(w.body)), head: local(s.head), dead: s.dead, gas: s.throttle > 0.5 };
  }

  private render() {
    const { c, sim: s } = this;
    const v = this.view();
    drawBackdrop(c, v, s.stage);
    worldTransform(c, v);
    drawProps(c, v, s.stage, s.terrain, this.mode === "play" ? this.load.best : 0);
    drawGround(c, v, s.stage, s.terrain);
    if (this.mode === "play") drawPickups(c, v, s.pickups);

    const p = s.chassis.getPosition();
    c.save();
    c.translate(p.x, -p.y);
    c.rotate(-s.chassis.getAngle());
    drawVehicle(c, s.vehicle, this.pose());
    c.restore();

    for (const q of this.particles) {
      c.globalAlpha = clamp(q.life / q.max, 0, 1) * (q.gravity < 0 ? 0.45 : 0.8);
      c.fillStyle = q.color;
      c.beginPath();
      c.arc(q.x, -q.y, q.r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    drawWeather(c, v, s.stage);

    if (this.crashAge > 0.18 && !this.photo) this.photo = this.takePhoto();
    if (this.mode !== "play") return;

    worldTransform(c, v);
    for (const f of this.floats) {
      c.globalAlpha = clamp((0.8 - f.age) * 3, 0, 1);
      label(c, f.text, f.x, -f.y - 0.9 - f.age * 1.6, 0.6, f.color, INK);
    }
    c.globalAlpha = 1;
    if (!this.reported) this.hud();
  }

  /** Crops the crash scene around the vehicle, before any HUD is painted over it. */
  private takePhoto(): string | null {
    const out = document.createElement("canvas");
    out.width = 720;
    out.height = 480;
    const g = out.getContext("2d");
    if (!g) return null;
    const { canvas } = this;
    const sw = Math.min(canvas.width, canvas.height * 0.95, 1300);
    const sh = (sw * 2) / 3;
    const v = this.view();
    const p = this.sim.chassis.getPosition();
    const cx = (v.ox + (p.x - v.x) * v.scale) * this.dpr;
    const cy = (v.oy - (p.y - v.y) * v.scale) * this.dpr;
    const sx = clamp(cx - sw / 2, 0, canvas.width - sw);
    const sy = clamp(cy - sh * 0.52, 0, Math.max(0, canvas.height - sh));
    g.drawImage(canvas, sx, sy, sw, sh, 0, 0, 720, 480);
    try {
      return out.toDataURL("image/jpeg", 0.88);
    } catch {
      return null;
    }
  }

  // ───────────── HUD ─────────────

  private text(t: string, x: number, y: number, size: number, fill = "#fff", align: CanvasTextAlign = "left") {
    const c = this.c;
    c.font = `${size}px ${DISPLAY}`;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = Math.max(3.5, size * 0.2);
    c.strokeStyle = INK;
    c.strokeText(t, x, y);
    c.fillStyle = fill;
    c.fillText(t, x, y);
  }

  private hud() {
    const { c, w, h, sim: s } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const u = clamp(Math.min(w / 900, h / 560), 0.68, 1.15);
    const narrow = w < 640;
    const pad = 14;

    // Fuel
    const low = s.fuel < 0.25;
    const flash = low && Math.sin(this.t * 11) > 0;
    drawFuelCan(c, pad + 16 * u, pad + 18 * u, 27 * u * (flash ? 1.18 : 1));
    const bx = pad + 40 * u;
    const bw = (narrow ? 130 : 190) * u;
    const bh = 22 * u;
    const by = pad + 7 * u;
    c.beginPath();
    c.roundRect(bx, by, bw, bh, 6 * u);
    c.fillStyle = flash ? "#7a1a12" : INK;
    c.fill();
    c.save();
    c.beginPath();
    c.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 4 * u);
    c.clip();
    c.fillStyle = s.fuel > 0.5 ? "#6fd02f" : s.fuel > 0.25 ? "#ffc526" : "#ff4a35";
    c.fillRect(bx + 3, by + 3, (bw - 6) * s.fuel, bh);
    c.fillStyle = "rgba(255,255,255,.35)";
    c.fillRect(bx + 3, by + 3, (bw - 6) * s.fuel, bh * 0.28);
    c.restore();

    // Coins
    drawCoin(c, pad + 16 * u, pad + 58 * u, 14 * u, 100);
    this.text((this.load.bank + s.coins).toLocaleString("en-US"), bx, pad + 58 * u, 25 * u, "#ffe15a");

    // Distance and level progress
    const cx = w / 2;
    const dy = narrow ? pad + 98 * u : pad + 18 * u;
    const from = s.level > 1 ? levelEnd(s.level - 1) : 0;
    const to = levelEnd(s.level);
    this.text(`${Math.floor(s.distance)}m`, cx, dy, 34 * u, "#fff", "center");
    const pw = 150 * u;
    c.beginPath();
    c.roundRect(cx - pw / 2, dy + 22 * u, pw, 10 * u, 5 * u);
    c.fillStyle = INK;
    c.fill();
    c.beginPath();
    c.roundRect(cx - pw / 2 + 2, dy + 22 * u + 2, Math.max(4, (pw - 4) * clamp((s.distance - from) / (to - from), 0, 1)), 10 * u - 4, 3 * u);
    c.fillStyle = "#ffc526";
    c.fill();
    this.text(`Level ${s.level}: ${to}m`, cx, dy + 45 * u, 15 * u, "#fff", "center");

    // Dials
    const r = Math.min(50 * u, (w - 254) / 4.4);
    const gy = h - r - 14;
    this.dial(cx - r * 1.08, gy, r, clamp(s.rpm, 0, 1), "RPM", `${Math.round(s.rpm * 8)}`);
    const kmh = s.speed * 3.6;
    this.dial(cx + r * 1.08, gy, r, clamp(kmh / 130, 0, 1), "KM/H", `${Math.round(kmh)}`);

    // Stunt banner
    const b = this.banners[0];
    if (b) {
      const pop = b.age < 0.15 ? 0.6 + (b.age / 0.15) * 0.5 : b.age < 0.25 ? 1.1 - (b.age - 0.15) : 1;
      c.save();
      c.globalAlpha = clamp((1.6 - b.age) * 4, 0, 1);
      c.translate(cx, narrow ? h * 0.27 : h * 0.29);
      c.scale(pop, pop);
      this.text(b.title, 0, 0, 44 * u, "#fff", "center");
      if (b.bonus) this.text(b.bonus, 0, 42 * u, 34 * u, "#ffe15a", "center");
      c.restore();
    }
  }

  private dial(x: number, y: number, r: number, value: number, unit: string, read: string) {
    const c = this.c;
    const a0 = Math.PI * 0.78;
    const a1 = Math.PI * 2.22;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = "#26282d";
    c.fill();
    c.lineWidth = r * 0.12;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.9, 0, 7);
    c.lineWidth = r * 0.07;
    c.strokeStyle = "#cfd3d8";
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.7, a0 + (a1 - a0) * 0.78, a1);
    c.lineWidth = r * 0.13;
    c.strokeStyle = "#e23b2e";
    c.stroke();
    c.strokeStyle = "#fff";
    c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8;
      c.moveTo(x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64);
      c.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    }
    c.stroke();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff";
    c.font = `${r * 0.34}px ${DISPLAY}`;
    c.fillText(read, x, y + r * 0.44);
    c.fillStyle = "#b9bec5";
    c.font = `${r * 0.2}px ${DISPLAY}`;
    c.fillText(unit, x, y + r * 0.7);
    const a = a0 + (a1 - a0) * value;
    c.lineCap = "round";
    c.lineWidth = r * 0.08;
    c.strokeStyle = "#ff5a3c";
    c.beginPath();
    c.moveTo(x - Math.cos(a) * r * 0.12, y - Math.sin(a) * r * 0.12);
    c.lineTo(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66);
    c.stroke();
    c.beginPath();
    c.arc(x, y, r * 0.1, 0, 7);
    c.fillStyle = "#e8eaee";
    c.fill();
  }
}
