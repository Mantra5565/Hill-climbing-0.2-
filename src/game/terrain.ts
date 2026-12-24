import { levelEnd, type StageSpec } from "./config";

export function hash(n: number, seed = 0): number {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function noise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash(i, seed) * 2 - 1;
  const b = hash(i + 1, seed) * 2 - 1;
  return a + (b - a) * f * f * (3 - 2 * f);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface Pickup {
  kind: "coin" | "fuel";
  x: number;
  y: number;
  value: number;
}

/** Fixed, endless track: the same stage always produces the same hills and pickups. */
export class Terrain {
  static readonly DX = 0.4;
  static readonly X0 = -36;
  private h: number[] = [0];
  private prevRaw: number;
  private coinCursor = 14;
  private coinGroup = 0;
  private fuelCursor = 75;
  private fuelIndex = 0;

  constructor(readonly stage: StageSpec) {
    this.prevRaw = this.raw(Terrain.X0);
    this.ensure(80);
    // Shift so the start line sits at height zero.
    const base = this.heightAt(0);
    for (let i = 0; i < this.h.length; i++) this.h[i] -= base;
  }

  private raw(x: number): number {
    const t = this.stage.terrain;
    const ramp = smooth(3, 45, x);
    const amp = t.amp0 + (t.amp1 - t.amp0) * (1 - Math.exp(-Math.max(0, x) / t.growth));
    let y =
      ramp * amp * (noise(x / t.long, t.seed) + 0.34 * noise(x / t.short, t.seed + 5)) +
      smooth(0, 15, x) * t.bump * noise(x / 1.7, t.seed + 9);
    if (x < -5) y += (x + 5) * (x + 5) * 0.12;
    return y;
  }

  ensure(x: number) {
    const s = this.stage.terrain.maxSlope;
    const need = Math.ceil((x - Terrain.X0) / Terrain.DX) + 2;
    while (this.h.length < need) {
      const i = this.h.length;
      const px = Terrain.X0 + i * Terrain.DX;
      const raw = this.raw(px);
      const slope = (raw - this.prevRaw) / Terrain.DX;
      this.prevRaw = raw;
      const limit = px < -4 ? 4 : s * (0.72 + 0.55 * (1 - Math.exp(-Math.max(0, px) / 700)));
      this.h.push(this.h[i - 1] + limit * Math.tanh(slope / limit) * Terrain.DX);
    }
  }

  sample(i: number): number {
    if (i < 0) return this.h[0];
    if (i >= this.h.length) this.ensure(Terrain.X0 + (i + 40) * Terrain.DX);
    return this.h[i];
  }

  heightAt(x: number): number {
    const f = (x - Terrain.X0) / Terrain.DX;
    const i = Math.floor(f);
    const a = this.sample(i);
    return a + (this.sample(i + 1) - a) * (f - i);
  }

  /** Pickups whose groups start before `untilX`, each returned exactly once. */
  takePickups(untilX: number): Pickup[] {
    const out: Pickup[] = [];
    const seed = this.stage.terrain.seed;
    while (this.fuelCursor < untilX) {
      const x = this.fuelCursor;
      out.push({ kind: "fuel", x, y: this.heightAt(x) + 0.75, value: 0 });
      this.fuelIndex++;
      this.fuelCursor += Math.min(380, 85 + this.fuelIndex * 17);
    }
    while (this.coinCursor < untilX) {
      const g = this.coinGroup++;
      const x0 = this.coinCursor;
      const count = 4 + Math.floor(hash(g, seed + 21) * 6);
      const roll = hash(g, seed + 22);
      const reach = x0 * 0.00035 + roll;
      const value = reach > 1.6 ? 500 : reach > 1.15 ? 100 : reach > 0.78 ? 25 : 5;
      const n = value === 500 ? Math.min(3, count) : count;
      const arc = hash(g, seed + 23) > 0.6 ? 0.5 + hash(g, seed + 24) * 1.1 : 0;
      for (let k = 0; k < n; k++) {
        const x = x0 + k * 0.95;
        const lift = 0.7 + arc * Math.sin((Math.PI * (k + 0.5)) / n);
        out.push({ kind: "coin", x, y: this.heightAt(x) + lift, value });
      }
      this.coinCursor = x0 + n * 0.95 + 9 + hash(g, seed + 25) * 15;
    }
    return out;
  }
}

export function levelAt(distance: number): number {
  let n = 1;
  while (distance >= levelEnd(n)) n++;
  return n;
}
