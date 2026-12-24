import type { StageSpec } from "./config";
import { INK } from "./drawVehicle";
import { hash, Terrain, type Pickup } from "./terrain";

type Ctx = CanvasRenderingContext2D;
export const DISPLAY = "'Lilita One', Impact, sans-serif";

export interface View {
  w: number;
  h: number;
  /** Camera centre in metres (y up) and where it lands on screen. */
  x: number;
  y: number;
  ox: number;
  oy: number;
  scale: number;
  dpr: number;
  t: number;
}

const wave = (x: number, s: number) =>
  Math.sin(x * 1 + s) * 0.5 + Math.sin(x * 0.43 + s * 2.1) * 0.7 + Math.sin(x * 1.9 + s * 0.7) * 0.18;

function ridge(c: Ctx, v: View, color: string, base: number, amp: number, freq: number, par: number, seed: number, kind: "soft" | "mesa" = "soft") {
  const at = (px: number) => {
    const wx = (px / v.scale + v.x * par) * freq;
    let n = wave(wx, seed);
    if (kind === "mesa") n = Math.tanh(Math.sin(wx + seed) * 7) * 0.55 + Math.tanh(Math.sin(wx * 0.57 + seed) * 9) * 0.55;
    return base - n * amp;
  };
  c.beginPath();
  c.moveTo(0, v.h);
  const step = kind === "mesa" ? 4 : 10;
  for (let px = 0; px <= v.w + step; px += step) c.lineTo(px, at(px));
  c.lineTo(v.w, v.h);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  return at;
}

function mountains(c: Ctx, v: View, base: number, size: number, par: number, seed: number, body: string, cap: string, lava = false) {
  const u = v.scale;
  const gap = 7;
  const off = v.x * par;
  const from = Math.floor(off / gap) - 2;
  for (let i = from; i < from + v.w / u / gap + 5; i++) {
    const cx = (i * gap + hash(i, seed) * 4 - off) * u;
    const h = size * u * (0.55 + hash(i, seed + 1) * 0.6);
    const w = h * (0.85 + hash(i, seed + 2) * 0.35);
    const lean = (hash(i, seed + 3) - 0.5) * 0.3 * w;
    const crater = lava && hash(i, seed + 4) > 0.55;
    const tip = crater ? w * 0.14 : 0;
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(cx - w, base);
    c.lineTo(cx + lean - tip, base - h);
    c.lineTo(cx + lean + tip, base - h);
    c.lineTo(cx + w, base);
    c.fill();
    // Shaded face
    c.fillStyle = "rgba(20,20,60,.12)";
    c.beginPath();
    c.moveTo(cx + lean, base - h);
    c.lineTo(cx + lean + tip, base - h);
    c.lineTo(cx + w, base);
    c.lineTo(cx + w * 0.15, base);
    c.fill();
    if (lava) {
      if (!crater) continue;
      // Glowing crater rim with streams running down the slopes
      const top = base - h;
      const mx = cx + lean;
      c.strokeStyle = cap;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.lineWidth = Math.max(2, h * 0.022);
      c.beginPath();
      c.moveTo(mx - tip, top);
      c.lineTo(mx + tip, top);
      c.moveTo(mx - tip * 0.45, top);
      c.lineTo(mx - tip * 0.75, top + h * 0.13);
      c.lineTo(mx - tip * 0.4, top + h * 0.22);
      c.lineTo(mx - tip * 0.95, top + h * 0.36);
      c.moveTo(mx + tip * 0.4, top);
      c.lineTo(mx + tip * 0.6, top + h * 0.1);
      c.lineTo(mx + tip * 0.35, top + h * 0.2);
      c.stroke();
      continue;
    }
    c.fillStyle = cap;
    const k = 0.34;
    const lx = cx + lean - (lean + w) * k;
    const rx = cx + lean + (w - lean) * k;
    const y = base - h * (1 - k);
    c.beginPath();
    c.moveTo(cx + lean, base - h);
    c.lineTo(rx, y);
    c.lineTo(rx + (lx - rx) * 0.28, y - h * 0.08);
    c.lineTo(rx + (lx - rx) * 0.5, y + h * 0.05);
    c.lineTo(rx + (lx - rx) * 0.74, y - h * 0.09);
    c.lineTo(lx, y);
    c.fill();
  }
}

function pine(c: Ctx, x: number, y: number, s: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const w = s * (0.34 - k * 0.075);
    const by = y - s * (0.1 + k * 0.24);
    c.moveTo(x - w, by);
    c.lineTo(x, by - s * 0.42);
    c.lineTo(x + w, by);
  }
  c.fill();
  c.fillRect(x - s * 0.04, y - s * 0.12, s * 0.08, s * 0.14);
}

function cloud(c: Ctx, x: number, y: number, s: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, s * 0.5, 0, 7);
  c.arc(x + s * 0.55, y - s * 0.22, s * 0.62, 0, 7);
  c.arc(x + s * 1.15, y, s * 0.46, 0, 7);
  c.rect(x, y, s * 1.15, s * 0.46);
  c.fill();
}

export function drawBackdrop(c: Ctx, v: View, stage: StageSpec) {
  const L = stage.look;
  const { w, h } = v;
  const u = v.scale;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, h * 0.85);
  g.addColorStop(0, L.sky[0]);
  g.addColorStop(0.6, L.sky[1]);
  g.addColorStop(1, L.sky[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);

  // Distant layers drift slightly with altitude.
  const drift = Math.tanh(v.y / 40) * h * 0.09;
  const horizon = Math.min(h, v.oy + u * 1.2) + drift;

  if (L.weather === "stars") {
    for (let i = 0; i < 130; i++) {
      const x = (((hash(i, 1) * 1.2 * w - v.x * 0.5) % w) + w) % w;
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(v.t * 0.7 + i));
      c.fillStyle = "#fff";
      const s = (0.8 + hash(i, 3) * 1.7) * Math.min(1, 0.4 + w / 900);
      c.fillRect(x, hash(i, 2) * h * 0.8, s, s);
    }
    c.globalAlpha = 1;
    // Home planet
    const r = Math.min(w, h) * 0.1;
    const ex = w * 0.76;
    const ey = h * 0.25 + drift * 0.3;
    c.save();
    c.beginPath();
    c.arc(ex, ey, r, 0, 7);
    c.fillStyle = "#3f8fe0";
    c.fill();
    c.clip();
    c.fillStyle = "#5fbf6a";
    for (const [a, b, s] of [[-0.45, -0.3, 0.42], [-0.1, -0.05, 0.3], [0.45, 0.3, 0.45], [-0.5, 0.55, 0.25]]) {
      c.beginPath();
      c.ellipse(ex + a * r, ey + b * r, s * r, s * r * 0.7, 0.5, 0, 7);
      c.fill();
    }
    c.fillStyle = "rgba(255,255,255,.75)";
    c.fillRect(ex - r, ey - r * 0.55, r * 1.3, r * 0.12);
    c.fillRect(ex - r * 0.2, ey + r * 0.2, r * 1.3, r * 0.1);
    c.fillStyle = "rgba(5,8,25,.55)";
    c.beginPath();
    c.arc(ex, ey, r * 1.4, 0, 7);
    c.arc(ex - r * 0.35, ey - r * 0.25, r * 1.05, 0, 7, true);
    c.fill();
    c.restore();
  } else {
    // Sun
    const r = Math.min(w, h) * (L.backdrop === "volcano" ? 0.11 : 0.065);
    const sx = w * 0.78;
    const sy = L.backdrop === "volcano" ? horizon - h * 0.2 : h * 0.2;
    c.fillStyle = "rgba(255,246,200,.28)";
    c.beginPath();
    c.arc(sx, sy, r * 1.55, 0, 7);
    c.fill();
    c.fillStyle = L.backdrop === "volcano" ? "#ffc15c" : "#fff6cf";
    c.beginPath();
    c.arc(sx, sy, r, 0, 7);
    c.fill();
    // Clouds
    const color = L.backdrop === "volcano" ? "rgba(60,22,36,.6)" : L.backdrop === "mesas" ? "rgba(255,247,225,.6)" : "rgba(255,255,255,.88)";
    const span = w + 320;
    for (let i = 0; i < 7; i++) {
      const s = Math.min(w, h) * (0.05 + hash(i, 8) * 0.05);
      const x = ((((hash(i, 7) * span + i * 190 - v.x * u * 0.03 - v.t * (3 + i)) % span) + span) % span) - 200;
      cloud(c, x, h * (0.1 + hash(i, 9) * 0.28), s, color);
    }
  }

  switch (L.backdrop) {
    case "hills": {
      mountains(c, v, horizon + u, 4.4, 0.05, 31, L.far, L.farCap);
      const at = ridge(c, v, L.mid, horizon - u * 0.9, u * 1.0, 0.16, 0.12, 4);
      const off = v.x * 0.12;
      for (let i = Math.floor(off / 1.1) - 1; i < (off + w / u) / 1.1 + 1; i++) {
        if (hash(i, 61) < 0.45) continue;
        const x = (i * 1.1 + hash(i, 62) * 0.8 - off) * u;
        pine(c, x, at(x) + u * 0.1, u * (0.8 + hash(i, 63) * 0.7), "#4f9a5e");
      }
      ridge(c, v, L.near, horizon + u * 0.7, u * 0.9, 0.2, 0.25, 9);
      break;
    }
    case "mesas":
      ridge(c, v, L.far, horizon - u * 1.7, u * 1.5, 0.22, 0.05, 3, "mesa");
      ridge(c, v, L.mid, horizon - u * 0.6, u * 1.3, 0.27, 0.11, 8, "mesa");
      ridge(c, v, L.near, horizon + u * 0.6, u * 0.8, 0.18, 0.24, 2);
      break;
    case "peaks":
      mountains(c, v, horizon + u, 7, 0.05, 41, L.far, L.farCap);
      mountains(c, v, horizon + u, 3.8, 0.11, 47, L.mid, "#ffffff");
      ridge(c, v, L.near, horizon + u * 0.4, u * 0.8, 0.2, 0.24, 2);
      break;
    case "craters":
      ridge(c, v, L.far, horizon - u * 1.2, u * 1.1, 0.3, 0.05, 3);
      ridge(c, v, L.mid, horizon - u * 0.3, u * 0.9, 0.24, 0.12, 6);
      ridge(c, v, L.near, horizon + u * 0.7, u * 0.7, 0.2, 0.24, 1);
      break;
    case "volcano":
      mountains(c, v, horizon + u, 8, 0.05, 53, L.far, L.farCap, true);
      mountains(c, v, horizon + u, 4, 0.12, 59, L.mid, L.farCap, true);
      ridge(c, v, L.near, horizon + u * 0.6, u * 0.9, 0.25, 0.25, 5);
      break;
  }
}

export function worldTransform(c: Ctx, v: View) {
  const k = v.scale * v.dpr;
  c.setTransform(k, 0, 0, k, (v.ox - v.x * v.scale) * v.dpr, (v.oy + v.y * v.scale) * v.dpr);
}

function prop(c: Ctx, kind: StageSpec["look"]["props"], pick: number, s: number) {
  c.lineJoin = "round";
  c.lineCap = "round";
  c.lineWidth = 0.055 / s;
  c.strokeStyle = INK;
  const blob = (fill: string, pts: number[][]) => {
    for (const pass of [0, 1]) {
      c.beginPath();
      for (const [x, y, r] of pts) {
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, 7);
      }
      if (pass) {
        c.fillStyle = fill;
        c.fill();
      } else {
        c.lineWidth = 0.11 / s;
        c.stroke();
        c.lineWidth = 0.055 / s;
      }
    }
  };
  const poly = (fill: string, d: string) => {
    const p = new Path2D(d);
    c.fillStyle = fill;
    c.fill(p);
    c.stroke(p);
  };
  if (kind === "meadow") {
    if (pick < 0.4) {
      poly("#7b4a28", "M-.14,.2 L-.09,-1.4 L.1,-1.4 L.16,.2 Z");
      blob("#4f9c34", [[-0.5, -1.7, 0.5], [0.45, -1.65, 0.52], [0, -2.25, 0.62]]);
      c.fillStyle = "#7cc64a";
      c.beginPath();
      c.arc(-0.16, -2.42, 0.32, 0, 7);
      c.arc(-0.6, -1.85, 0.2, 0, 7);
      c.fill();
    } else if (pick < 0.7) {
      poly("#7b4a28", "M-.1,.2 L-.1,-.4 L.1,-.4 L.1,.2 Z");
      poly("#2f7f43", "M-.85,-.35 L0,-1.6 L.85,-.35 Z");
      poly("#38914d", "M-.68,-1.05 L0,-2.2 L.68,-1.05 Z");
      poly("#45a55b", "M-.48,-1.75 L0,-2.75 L.48,-1.75 Z");
    } else blob("#5caa38", [[-0.4, -0.15, 0.32], [0.38, -0.12, 0.3], [0, -0.32, 0.42]]);
  } else if (kind === "desert") {
    if (pick < 0.6) {
      poly("#4d9b4b", "M-.2,.2 L-.2,-.7 L-.55,-.7 Q-.82,-.72 -.82,-1 L-.82,-1.4 Q-.68,-1.55 -.54,-1.4 L-.54,-1 L-.2,-1 L-.2,-2 Q0,-2.25 .2,-2 L.2,-1.25 L.48,-1.25 L.48,-1.7 Q.62,-1.85 .76,-1.7 L.76,-1.2 Q.74,-.95 .5,-.95 L.2,-.95 L.2,.2 Z");
      c.strokeStyle = "#8fd07a";
      c.stroke(new Path2D("M-.05,-1.9 L-.05,-.1 M-.68,-1.35 L-.68,-1.02 M.6,-1.6 L.6,-1.25"));
    } else if (pick < 0.85) poly("#b96f3a", "M-.8,.2 L-.66,-.35 L-.2,-.6 L.3,-.5 L.7,-.1 L.8,.2 Z");
    else {
      poly("#f3ead2", "M-.36,.1 Q-.4,-.42 0,-.44 Q.42,-.42 .36,-.06 L.2,-.02 L.2,.12 L-.2,.12 Z");
      c.fillStyle = INK;
      c.beginPath();
      c.arc(-0.12, -0.16, 0.09, 0, 7);
      c.arc(0.16, -0.16, 0.09, 0, 7);
      c.fill();
    }
  } else if (kind === "snow") {
    if (pick < 0.62) {
      poly("#6b4a35", "M-.1,.2 L-.1,-.4 L.1,-.4 L.1,.2 Z");
      poly("#3c7a78", "M-.85,-.35 L0,-1.6 L.85,-.35 Z");
      poly("#478b87", "M-.68,-1.05 L0,-2.2 L.68,-1.05 Z");
      poly("#ffffff", "M-.48,-1.75 L0,-2.75 L.48,-1.75 L.2,-1.9 L0,-1.72 L-.22,-1.92 Z");
    } else if (pick < 0.84) {
      blob("#ffffff", [[0, -0.3, 0.45], [0, -0.95, 0.32]]);
      poly("#f58a1f", "M.1,-.98 L.5,-.9 L.1,-.85 Z");
      c.fillStyle = INK;
      c.beginPath();
      c.arc(0.08, -1.08, 0.05, 0, 7);
      c.fill();
    } else poly("#a8daf2", "M-.55,.2 L-.35,-.7 L-.12,-.2 L.1,-1.2 L.36,-.3 L.5,-.6 L.65,.2 Z");
  } else if (kind === "moon") {
    if (pick < 0.75) poly("#9a9eac", "M-.7,.2 L-.6,-.3 L-.15,-.55 L.35,-.42 L.66,0 L.7,.2 Z");
    else {
      c.stroke(new Path2D("M0,.2 L0,-1.7"));
      poly("#ff6d3a", "M0,-1.7 L.9,-1.62 L.86,-1.15 L0,-1.1 Z");
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(0.42, -1.4, 0.13, 0, 7);
      c.fill();
    }
  } else {
    if (pick < 0.55) {
      poly("#2b1f22", "M-.12,.2 L-.1,-.9 L-.55,-1.5 L-.46,-1.56 L-.05,-1.15 L.0,-2 L.1,-2 L.1,-1.0 L.55,-1.4 L.62,-1.32 L.14,-.7 L.16,.2 Z");
    } else {
      poly("#4a383c", "M-.7,.2 L-.42,-.8 L-.1,-.5 L.15,-1.15 L.45,-.4 L.75,.2 Z");
      c.strokeStyle = "#ff7a2a";
      c.stroke(new Path2D("M-.3,-.4 L-.1,-.15 L-.2,.1 M.16,-.8 L.22,-.4"));
    }
  }
}

export function drawProps(c: Ctx, v: View, stage: StageSpec, terrain: Terrain, best: number) {
  const x0 = v.x - v.ox / v.scale - 3;
  const x1 = x0 + v.w / v.scale + 6;
  const cell = 6.5;
  for (let i = Math.floor(x0 / cell); i <= x1 / cell; i++) {
    if (hash(i, 81) < 0.35) continue;
    const x = i * cell + hash(i, 82) * 4;
    c.save();
    c.translate(x, -terrain.heightAt(x));
    const s = 0.85 + hash(i, 83) * 0.55;
    c.scale(hash(i, 85) > 0.5 ? s : -s, s);
    prop(c, stage.look.props, hash(i, 84), s);
    c.restore();
  }
  // Distance boards every 100 m
  for (let m = Math.max(100, Math.ceil(x0 / 100) * 100); m <= x1; m += 100) {
    c.save();
    c.translate(m, -terrain.heightAt(m));
    c.lineWidth = 0.06;
    c.strokeStyle = INK;
    c.fillStyle = "#8a5a32";
    c.fillRect(-0.07, -1.5, 0.14, 1.7);
    c.strokeRect(-0.07, -1.5, 0.14, 1.7);
    c.beginPath();
    c.roundRect(-0.72, -1.95, 1.44, 0.66, 0.1);
    c.fillStyle = "#ffcb2e";
    c.fill();
    c.stroke();
    label(c, `${m}`, 0, -1.6, 0.46, INK);
    c.restore();
  }
  if (best > 20 && best > x0 && best < x1) {
    c.save();
    c.translate(best, -terrain.heightAt(best));
    c.lineWidth = 0.06;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(0, 0.2);
    c.lineTo(0, -2.7);
    c.stroke();
    c.beginPath();
    c.moveTo(0, -2.7);
    const flap = Math.sin(v.t * 5) * 0.06;
    c.quadraticCurveTo(0.6, -2.85 + flap, 1.35, -2.62 - flap);
    c.lineTo(1.3, -2.08 - flap);
    c.quadraticCurveTo(0.6, -2.28 + flap, 0, -2.08);
    c.closePath();
    c.fillStyle = "#e23b2e";
    c.fill();
    c.stroke();
    label(c, "BEST", 0.64, -2.4, 0.38, "#fff");
    c.restore();
  }
}

/** World-space text. Drawn at 100px and scaled down so tiny metre sizes stay crisp. */
export function label(c: Ctx, text: string, x: number, y: number, size: number, fill: string, stroke?: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.font = `100px ${DISPLAY}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  if (stroke) {
    c.lineWidth = 22;
    c.strokeStyle = stroke;
    c.strokeText(text, 0, 4);
  }
  c.fillStyle = fill;
  c.fillText(text, 0, 4);
  c.restore();
}

export function drawGround(c: Ctx, v: View, stage: StageSpec, terrain: Terrain) {
  const L = stage.look;
  const DX = Terrain.DX;
  const x0 = v.x - v.ox / v.scale - 1;
  const x1 = x0 + v.w / v.scale + 2;
  const bottom = -v.y + (v.h - v.oy) / v.scale + 1;
  const i0 = Math.floor((x0 - Terrain.X0) / DX);
  const i1 = Math.ceil((x1 - Terrain.X0) / DX);
  const xs = (i: number) => Terrain.X0 + i * DX;
  const top: number[] = [];
  for (let i = i0; i <= i1; i++) top.push(-terrain.sample(i));

  const below = (offset: (i: number) => number, fill: string) => {
    c.beginPath();
    for (let i = i0; i <= i1; i++) c.lineTo(xs(i), top[i - i0] + offset(i));
    c.lineTo(xs(i1), bottom + 20);
    c.lineTo(xs(i0), bottom + 20);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };

  below(() => 0, L.soil);
  below((i) => 2.1 + Math.sin(xs(i) * 0.5) * 0.35 + Math.sin(xs(i) * 0.21) * 0.4, L.soilDark);
  c.globalAlpha = 0.35;
  below((i) => 4.6 + Math.sin(xs(i) * 0.33 + 2) * 0.5, INK);
  c.globalAlpha = 1;

  // Stones embedded in the soil
  const cell = 1.5;
  const lava = L.props === "lava";
  for (let gx = Math.floor(x0 / cell); gx <= x1 / cell; gx++) {
    for (let gy = 0; gy < 5; gy++) {
      const id = gx * 31 + gy * 7919;
      if (hash(id, 91) < 0.42) continue;
      const x = (gx + hash(id, 92)) * cell;
      const depth = 0.75 + gy * 1.05 + hash(id, 93) * 0.7;
      const y = -terrain.heightAt(x) + depth;
      if (y > bottom) continue;
      const r = 0.07 + hash(id, 94) * 0.14;
      c.globalAlpha = lava ? 0.85 - gy * 0.1 : 0.7 - gy * 0.12;
      c.fillStyle = L.pebble;
      c.beginPath();
      c.ellipse(x, y, r * 1.5, r, hash(id, 95) * 2 - 1, 0, 7);
      c.fill();
    }
  }
  c.globalAlpha = 1;

  // Turf: scalloped lower edge, bright lip
  const strip = (from: number, to: (x: number) => number, fill: string) => {
    c.beginPath();
    for (let i = i0; i <= i1; i++) c.lineTo(xs(i), top[i - i0] + from);
    for (let i = i1; i >= i0; i--) c.lineTo(xs(i), top[i - i0] + to(xs(i)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const drip = (x: number) => Math.abs(Math.sin(x * 2.3)) * 0.12 + Math.abs(Math.sin(x * 1.1 + 1)) * 0.08;
  strip(0, (x) => 0.5 + drip(x), L.topDark);
  strip(0, (x) => 0.36 + drip(x) * 0.8, L.top);
  strip(0, () => 0.12, L.topLight);

  if (L.props === "meadow") {
    c.strokeStyle = L.topDark;
    c.lineWidth = 0.05;
    c.beginPath();
    for (let k = Math.floor(x0 / 0.55); k <= x1 / 0.55; k++) {
      if (hash(k, 101) < 0.5) continue;
      const x = (k + hash(k, 102)) * 0.55;
      const y = -terrain.heightAt(x);
      const s = 0.1 + hash(k, 103) * 0.12;
      c.moveTo(x, y);
      c.lineTo(x - s * 0.5, y - s);
      c.moveTo(x, y);
      c.lineTo(x + s * 0.4, y - s * 1.15);
    }
    c.stroke();
  }
  c.beginPath();
  for (let i = i0; i <= i1; i++) c.lineTo(xs(i), top[i - i0]);
  c.lineWidth = 0.055;
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.stroke();
}

const COIN: Record<number, [string, string, string]> = {
  5: ["#f0a63a", "#ffd27a", "#a5611a"],
  25: ["#d9e0e6", "#ffffff", "#7d8994"],
  100: ["#ffd02b", "#fff2a0", "#b27a00"],
  500: ["#5fd0ff", "#d5f5ff", "#1674ad"],
};

export function drawCoin(c: Ctx, x: number, y: number, r: number, value: number) {
  const [base, light, dark] = COIN[value] ?? COIN[5];
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = base;
  c.fill();
  c.lineWidth = r * 0.17;
  c.strokeStyle = INK;
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.76, 0, 7);
  c.lineWidth = r * 0.12;
  c.strokeStyle = light;
  c.stroke();
  label(c, `${value}`, x, y, r * (value > 99 ? 0.8 : value > 9 ? 1 : 1.2), dark);
}

export function drawFuelCan(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = "round";
  c.lineWidth = 0.09;
  c.strokeStyle = INK;
  c.beginPath();
  c.moveTo(-0.42, 0.55);
  c.lineTo(-0.42, -0.3);
  c.lineTo(-0.2, -0.55);
  c.lineTo(0.3, -0.55);
  c.lineTo(0.42, -0.4);
  c.lineTo(0.42, 0.55);
  c.closePath();
  c.fillStyle = "#e0301e";
  c.fill();
  c.stroke();
  c.fillStyle = "#ff7a62";
  c.fillRect(-0.34, -0.25, 0.09, 0.7);
  c.beginPath();
  c.roundRect(-0.02, -0.46, 0.3, 0.13, 0.05);
  c.fillStyle = INK;
  c.fill();
  c.fillStyle = "#ffcb2e";
  c.strokeRect(-0.42, -0.7, 0.18, 0.2);
  c.fillRect(-0.42, -0.7, 0.18, 0.2);
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(0, -0.18);
  c.quadraticCurveTo(0.28, 0.12, 0.2, 0.26);
  c.arc(0, 0.22, 0.2, 0.1, Math.PI - 0.1);
  c.quadraticCurveTo(-0.28, 0.12, 0, -0.18);
  c.fill();
  c.restore();
}

export function drawPickups(c: Ctx, v: View, list: Pickup[]) {
  const x0 = v.x - v.ox / v.scale - 1;
  const x1 = x0 + v.w / v.scale + 2;
  for (const p of list) {
    if (p.x < x0 || p.x > x1) continue;
    if (p.kind === "coin") drawCoin(c, p.x, -p.y, 0.34, p.value);
    else drawFuelCan(c, p.x, -p.y + Math.sin(v.t * 3 + p.x) * 0.06, 0.95);
  }
}

export function drawWeather(c: Ctx, v: View, stage: StageSpec) {
  const kind = stage.look.weather;
  if (kind !== "snow" && kind !== "embers") return;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const snow = kind === "snow";
  const n = Math.min(120, Math.round((v.w * v.h) / 9000));
  for (let i = 0; i < n; i++) {
    const z = 0.4 + hash(i, 3) * 0.6;
    const fall = v.t * (snow ? 55 : -45) * z + v.y * v.scale * z * 0.6;
    const x = hash(i, 1) * v.w - v.x * v.scale * z * 0.6 + Math.sin(v.t * 1.3 + i) * 14;
    const y = hash(i, 2) * v.h + fall;
    c.globalAlpha = snow ? 0.85 * z : 0.4 + 0.5 * Math.abs(Math.sin(v.t * 4 + i));
    c.fillStyle = snow ? "#fff" : i % 3 ? "#ff8a2a" : "#ffd36b";
    c.beginPath();
    c.arc(((x % v.w) + v.w) % v.w, ((y % v.h) + v.h) % v.h, (snow ? 3.2 : 1.9) * z, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}
