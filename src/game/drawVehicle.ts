import type { VehicleSpec } from "./config";

type Ctx = CanvasRenderingContext2D;

/** Pose in chassis space: metres, y pointing down, clockwise angles. */
export interface Pose {
  wheels: { x: number; y: number; a: number }[];
  head: { x: number; y: number; a: number };
  dead: boolean;
  gas: boolean;
}

export const INK = "#1f1613";
const cache = new Map<string, Path2D>();
const P = (d: string) => {
  let p = cache.get(d);
  if (!p) cache.set(d, (p = new Path2D(d)));
  return p;
};

export const restPose = (v: VehicleSpec): Pose => ({
  wheels: v.wheels.map((w, i) => ({ x: w.x, y: -w.y - 0.02, a: i * 0.7 })),
  head: { x: v.head.x, y: -v.head.y, a: 0 },
  dead: false,
  gas: false,
});

function shape(c: Ctx, d: string, fill: string | null, lw = 0.055, stroke = INK) {
  const p = P(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (lw) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}

/** Fill a shape with lit top and shaded underside, then ink the outline. */
function bodywork(c: Ctx, d: string, base: string, light: string, dark: string, y0: number, y1: number, extra?: () => void) {
  const p = P(d);
  c.save();
  c.clip(p);
  c.fillStyle = base;
  c.fillRect(-3, -3, 6, 6);
  c.fillStyle = dark;
  c.fillRect(-3, y0 + (y1 - y0) * 0.62, 6, 3);
  c.fillStyle = light;
  c.fillRect(-3, y0, 6, (y1 - y0) * 0.16);
  extra?.();
  c.restore();
  c.lineWidth = 0.06;
  c.strokeStyle = INK;
  c.stroke(p);
}

function tube(c: Ctx, pts: number[][], w: number, color: string) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = w + 0.07;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}

function disc(c: Ctx, x: number, y: number, r: number, fill: string, lw = 0.05) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (lw) {
    c.lineWidth = lw;
    c.strokeStyle = INK;
    c.stroke();
  }
}

function spring(c: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, w = 0.1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 0.05) return;
  c.save();
  c.translate(x0, y0);
  c.rotate(Math.atan2(y1 - y0, x1 - x0));
  c.beginPath();
  c.moveTo(0, 0);
  const n = 6;
  for (let i = 0; i < n; i++) c.lineTo((len * (i + 0.5)) / n, i % 2 ? w : -w);
  c.lineTo(len, 0);
  c.lineWidth = 0.1;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 0.05;
  c.strokeStyle = color;
  c.stroke();
  c.restore();
}

function wheel(c: Ctx, w: { x: number; y: number; a: number }, r: number, style: "offroad" | "spoke" | "slick" | "mesh", rim: string) {
  c.save();
  c.translate(w.x, w.y);
  c.rotate(w.a);
  if (style === "mesh") {
    disc(c, 0, 0, r - 0.03, "#8d95a5", 0.07);
    c.lineWidth = 0.025;
    c.strokeStyle = "#dfe4ee";
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      c.lineTo(Math.cos(a + 0.5) * r * 0.9, Math.sin(a + 0.5) * r * 0.9);
      c.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      c.lineTo(Math.cos(a - 0.5) * r * 0.9, Math.sin(a - 0.5) * r * 0.9);
      c.stroke();
    }
    disc(c, 0, 0, r * 0.45, rim, 0.05);
    disc(c, 0, 0, r * 0.16, "#3a4152", 0);
    c.fillStyle = INK;
    for (let i = 0; i < 4; i++) disc(c, Math.cos(i * 1.571) * r * 0.31, Math.sin(i * 1.571) * r * 0.31, 0.025, INK, 0);
    c.restore();
    return;
  }
  // Tyre with tread blocks
  const lugs = style === "slick" ? 0 : style === "spoke" ? 22 : r > 0.6 ? 16 : 14;
  c.fillStyle = "#17171a";
  for (let i = 0; i < lugs; i++) {
    c.save();
    c.rotate((i / lugs) * Math.PI * 2);
    c.fillRect(r - 0.09, -r * 0.1, 0.09, r * 0.2);
    c.restore();
  }
  disc(c, 0, 0, r - (lugs ? 0.04 : 0.01), "#2b2b30", 0.05);
  c.beginPath();
  c.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  c.lineWidth = 0.025;
  c.strokeStyle = "#55555e";
  c.stroke();

  if (style === "spoke") {
    disc(c, 0, 0, r * 0.72, "#c9d6dd", 0.05);
    disc(c, 0, 0, r * 0.62, "#6f7f88", 0);
    c.lineWidth = 0.022;
    c.strokeStyle = "#eef3f5";
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI) / 4.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
      c.stroke();
    }
    disc(c, 0, 0, r * 0.18, rim, 0.04);
  } else {
    disc(c, 0, 0, r * 0.6, rim, 0.05);
    const holes = style === "slick" ? 6 : 5;
    for (let i = 0; i < holes; i++) {
      const a = (i / holes) * Math.PI * 2;
      disc(c, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, r * 0.12, "#33333a", 0);
    }
    disc(c, 0, 0, r * 0.15, "#f1ede2", 0.035);
  }
  c.restore();
}

type Hat = "cap" | "moto" | "bandana" | "racer" | "space";

function headArt(c: Ctx, h: Pose["head"], r: number, hat: Hat, dead: boolean) {
  c.save();
  c.translate(h.x, h.y);
  c.rotate(h.a);
  c.scale(r / 0.3, r / 0.3);
  const skin = "#f0b98a";
  if (hat === "space") {
    disc(c, 0, 0, 0.32, "#f4f6fa", 0.055);
  }
  // Face
  if (hat !== "space") disc(c, 0, 0, 0.29, skin, 0.05);
  else disc(c, 0.03, 0, 0.24, skin, 0);
  if (hat !== "moto" && hat !== "space") {
    // Ear, sideburn and moustache
    c.fillStyle = "#5a331c";
    c.fill(P("M-.2,-.08 L-.04,-.08 L-.05,.12 L-.13,.14 Z"));
    disc(c, -0.09, 0.04, 0.065, "#e3a373", 0.03);
  }
  // Eye
  if (dead) {
    c.lineWidth = 0.04;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(0.06, -0.09);
    c.lineTo(0.17, 0.02);
    c.moveTo(0.17, -0.09);
    c.lineTo(0.06, 0.02);
    c.stroke();
  } else {
    disc(c, 0.12, -0.04, 0.07, "#fff", 0.025);
    disc(c, 0.145, -0.035, 0.032, INK, 0);
  }
  shape(c, "M.24,-.03 Q.38,.0 .35,.07 Q.3,.11 .22,.08", skin, 0.035);
  if (hat !== "moto") {
    if (hat !== "space") shape(c, "M.04,.13 Q.14,.06 .27,.12 Q.29,.17 .2,.17 Q.1,.17 .04,.13 Z", "#5a331c", 0.02);
    if (dead) {
      disc(c, 0.17, 0.2, 0.035, "#6b2020", 0);
    }
  }
  if (hat === "cap") {
    shape(c, "M-.3,-.07 Q-.32,-.35 .0,-.36 Q.24,-.35 .27,-.12 L.48,-.1 Q.5,-.04 .44,-.04 L.1,-.09 Z", "#2f6fbf", 0.05);
    shape(c, "M-.27,-.13 Q-.2,-.29 -.02,-.31", null, 0.03, "#7fb2ea");
  } else if (hat === "bandana") {
    shape(c, "M-.29,-.06 Q-.3,-.34 .0,-.34 Q.26,-.33 .28,-.13 Z", "#c8322b", 0.05);
    shape(c, "M-.27,-.09 L-.5,-.2 L-.44,-.05 L-.52,.06 Z", "#c8322b", 0.04);
    for (const [x, y] of [[-0.12, -0.2], [0.05, -0.25], [0.16, -0.17]]) disc(c, x, y, 0.025, "#fff", 0);
  } else if (hat === "racer") {
    shape(c, "M-.12,.3 Q-.37,.18 -.34,-.08 Q-.28,-.38 .04,-.37 Q.3,-.34 .32,-.14 L.02,-.14 L-.02,.1 Z", "#f4efe2", 0.05);
    shape(c, "M-.3,-.17 Q-.2,-.35 .02,-.36 L.06,-.27 Q-.12,-.27 -.22,-.12 Z", "#d3342b", 0);
    shape(c, "M.0,-.14 L.32,-.14", null, 0.05);
  } else if (hat === "moto") {
    shape(c, "M-.1,.32 Q-.38,.2 -.35,-.08 Q-.28,-.39 .06,-.37 Q.3,-.34 .32,-.16 L.0,-.13 L-.0,.08 L.36,.12 Q.38,.27 .26,.31 Z", "#ffc61a", 0.05);
    shape(c, "M.1,-.3 L.52,-.33 L.5,-.24 L.22,-.18 Z", "#23232a", 0.04);
    shape(c, "M-.3,-.12 L-.05,-.06 L-.05,.02 L-.31,.0 Z", "#23232a", 0);
  } else if (hat === "space") {
    c.fillStyle = "rgba(120,190,255,.28)";
    c.beginPath();
    c.arc(0.04, 0, 0.25, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 0.04;
    c.strokeStyle = "#e0a92e";
    c.stroke();
    c.lineWidth = 0.04;
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.beginPath();
    c.arc(0.04, 0, 0.19, -2.5, -1.7);
    c.stroke();
  }
  c.restore();
}

function torso(c: Ctx, hip: number[], head: Pose["head"], r: number, shirt: string, hand: number[], sleeve = shirt, dead = false) {
  const neck = [head.x - 0.04 - Math.sin(-head.a) * r * 0.8, head.y + r * 0.85];
  tube(c, [neck, [neck[0], neck[1] + 0.12]], 0.14, "#e3a373");
  tube(c, [hip, [(hip[0] + neck[0]) / 2 - 0.04, (hip[1] + neck[1]) / 2 + 0.03], [neck[0], neck[1] + 0.16]], 0.34, shirt);
  const sh = [neck[0] + 0.03, neck[1] + 0.22];
  const target = dead ? [sh[0] + 0.32, sh[1] - 0.28] : hand;
  const elbow = [(sh[0] + target[0]) / 2 - 0.02, Math.max(sh[1], target[1]) + 0.12];
  tube(c, [sh, elbow, target], 0.12, sleeve);
  disc(c, target[0], target[1], 0.075, "#e3a373", 0.035);
}

const JEEP =
  "M-1.5,-.34 L-.76,-.36 Q-.68,-.04 -.5,-.04 L.3,-.04 Q.42,-.06 .46,-.4 L1.25,-.31 Q1.56,-.25 1.56,.04 L1.54,.28 L1.44,.28 A.52,.52 0 0 0 .46,.28 L-.41,.28 A.52,.52 0 0 0 -1.39,.28 L-1.54,.28 Z";

function jeep(c: Ctx, v: VehicleSpec, p: Pose) {
  // Spare wheel on the tailgate
  wheel(c, { x: -1.62, y: -0.12, a: 0.4 }, 0.31, "offroad", "#d9d2c0");
  // Windshield
  shape(c, "M.5,-.38 L.27,-.9 L.36,-.92 L.62,-.38 Z", "rgba(190,230,245,.75)", 0.05);
  shape(c, "M-.72,-.02 L-.66,-.62 Q-.6,-.72 -.5,-.66 L-.42,.05 Z", "#3a2f2c", 0.05); // seat back
  torso(c, [-0.34, 0.0], p.head, v.head.r, "#e9dfc8", [0.2, -0.36], "#e9dfc8", p.dead);
  shape(c, "M.12,-.5 L.3,-.22", null, 0.07);
  shape(c, "M.21,-.36 L.4,-.24", null, 0.05);
  headArt(c, p.head, v.head.r, "cap", p.dead);
  shape(c, "M-1.4,.2 L1.42,.2 L1.42,.36 L-1.4,.36 Z", "#352c2a", 0.05);
  p.wheels.forEach((w, i) => spring(c, v.wheels[i].x + (i ? -0.16 : 0.16), 0.1, w.x, w.y, "#ffcb2e"));
  bodywork(c, JEEP, "#dd3527", "#f7705a", "#ab2119", -0.4, 0.3, () => {
    c.fillStyle = "#f6efe0";
    c.fillRect(-1.6, -0.02, 1.0, 0.09);
    c.fillRect(0.4, -0.02, 1.2, 0.09);
  });
  shape(c, "M-.5,-.04 L-.44,.28 M.3,-.04 L.34,.28", null, 0.035); // door seams
  shape(c, "M-.3,.08 L-.12,.08", null, 0.05);
  // Fender flares
  shape(c, "M1.5,.3 A.56,.56 0 0 0 .4,.3", null, 0.13);
  shape(c, "M-.35,.3 A.56,.56 0 0 0 -1.45,.3", null, 0.13);
  // Headlight, bumper, jerry can, exhaust
  disc(c, 1.44, -0.1, 0.095, "#fff3b0", 0.05);
  shape(c, "M1.48,.14 L1.72,.14 L1.72,.3 L1.48,.3 Z", "#8b8f94", 0.05);
  shape(c, "M-1.38,-.62 L-1.0,-.62 L-1.0,-.35 L-1.38,-.35 Z M-1.29,-.69 L-1.1,-.69", "#3f6b3a", 0.05);
  shape(c, "M.72,-.35 L.98,-.32", null, 0.035);
  shape(c, "M-1.5,.24 L-1.78,.3", null, 0.1, "#777");
  p.wheels.forEach((w, i) => wheel(c, w, v.wheels[i].r, "offroad", "#e8e0cc"));
}

function bike(c: Ctx, v: VehicleSpec, p: Pose) {
  const [rear, front] = p.wheels;
  // Far leg/boot
  tube(c, [[-0.24, -0.46], [0.2, -0.3], [0.02, 0.12]], 0.15, "#17345e");
  tube(c, [[-0.05, 0.12], [rear.x, rear.y]], 0.1, "#b9c0c7");
  spring(c, -0.2, -0.2, (rear.x - 0.05) / 2, (rear.y + 0.12) / 2, "#ffcb2e", 0.08);
  wheel(c, rear, v.wheels[0].r, "spoke", "#2f7de0");
  wheel(c, front, v.wheels[1].r, "spoke", "#2f7de0");
  tube(c, [[0.42, -0.72], [0.56, -0.3]], 0.13, "#ffc61a");
  tube(c, [[0.55, -0.34], [front.x, front.y]], 0.08, "#dfe5ea");
  // Engine and frame
  shape(c, "M-.22,-.06 L.3,-.12 L.36,.18 L.12,.32 L-.2,.26 Z", "#6d747b", 0.05);
  disc(c, 0.02, 0.14, 0.13, "#a9b1b8", 0.04);
  shape(c, "M.08,-.1 L.27,-.13 M.09,-.03 L.29,-.06", null, 0.035);
  shape(c, "M.3,-.02 Q.48,.22 .16,.32 L-.3,.2 L-.86,-.12", null, 0.13);
  shape(c, "M.3,-.02 Q.48,.22 .16,.32 L-.3,.2 L-.86,-.12", null, 0.06, "#cfd5da");
  bodywork(c, "M-1.12,-.58 L-.38,-.44 Q-.1,-.42 .08,-.52 Q.3,-.66 .5,-.6 L.6,-.34 L.3,-.02 L.06,-.12 L-.32,-.2 L-.5,-.34 Z", "#2f7de0", "#7db5ff", "#1c55a5", -0.62, 0, () => {
    c.fillStyle = "#fff";
    c.fill(P("M.02,-.5 L.2,-.56 L.42,-.2 L.3,-.06 Z"));
  });
  shape(c, "M-.7,-.54 L-.36,-.47 Q-.1,-.44 .1,-.54 L.12,-.6 L-.1,-.55 L-.66,-.62 Z", "#24242a", 0.04);
  shape(c, "M.38,.0 Q.7,-.18 1.18,.02 L1.16,.06 Q.75,-.06 .42,.08 Z", "#2f7de0", 0.045);
  shape(c, "M.46,-.72 L.68,-.62 L.64,-.38 L.52,-.42 Z", "#ffc61a", 0.045);
  // Rider
  torso(c, [-0.26, -0.56], p.head, v.head.r, "#ffc61a", [0.46, -0.84], "#23232a", p.dead);
  tube(c, [[-0.26, -0.52], [0.24, -0.4], [0.04, 0.0]], 0.17, "#24508f");
  tube(c, [[0.04, 0.02], [0.03, 0.16], [0.16, 0.17]], 0.12, "#f2f2f2");
  headArt(c, p.head, v.head.r, "moto", p.dead);
  tube(c, [[0.4, -0.8], [0.52, -0.86]], 0.05, "#23232a");
}

const MONSTER =
  "M-1.76,-.68 L-.64,-.68 Q-.58,-.3 -.42,-.3 L.35,-.3 Q.46,-.32 .52,-.72 L1.45,-.62 Q1.8,-.56 1.8,-.22 L1.78,.0 L1.7,.0 A.86,.86 0 0 0 .7,.0 L-.65,.0 A.86,.86 0 0 0 -1.65,.0 L-1.76,.0 Z";

function monster(c: Ctx, v: VehicleSpec, p: Pose) {
  // Axle links
  p.wheels.forEach((w, i) => {
    tube(c, [[i ? 0.25 : -0.2, 0.12], [w.x, w.y]], 0.1, "#9aa0a8");
    spring(c, v.wheels[i].x + (i ? -0.32 : 0.32), -0.02, w.x + (i ? -0.1 : 0.1), w.y - 0.05, "#f04f3e", 0.13);
  });
  shape(c, "M-1.4,-.02 L1.5,-.02 L1.3,.16 L-1.2,.16 Z", "#2c2a30", 0.05);
  // Rollbar and exhaust stacks
  tube(c, [[-0.92, -0.66], [-0.86, -1.4], [-0.62, -1.4], [-0.6, -0.66]], 0.07, "#c9ced4");
  disc(c, -0.62, -1.5, 0.1, "#fff3b0", 0.045);
  shape(c, "M.54,-.7 L.28,-1.22 L.38,-1.25 L.68,-.7 Z", "rgba(190,230,245,.7)", 0.05);
  torso(c, [-0.24, -0.3], p.head, v.head.r, "#38383f", [0.26, -0.68], "#e3a373", p.dead);
  shape(c, "M.18,-.82 L.36,-.52 M.27,-.67 L.46,-.55", null, 0.06);
  headArt(c, p.head, v.head.r, "bandana", p.dead);
  bodywork(c, MONSTER, "#6a35b8", "#9d6be6", "#4a2087", -0.7, 0.02, () => {
    c.fillStyle = "#ffb81f";
    c.fill(P("M1.9,-.02 L1.9,-.5 Q1.5,-.44 1.3,-.5 Q1.42,-.36 1.1,-.38 Q.8,-.42 .55,-.5 Q.72,-.32 .45,-.24 Q.1,-.2 -.3,-.24 Q.1,-.1 .5,-.08 Z"));
    c.fillStyle = "#f3542b";
    c.fill(P("M1.9,.0 L1.9,-.3 Q1.5,-.28 1.25,-.32 Q1.3,-.2 1.0,-.22 Q.75,-.24 .55,-.18 Q.9,-.08 1.2,0 Z"));
  });
  shape(c, "M-.42,-.3 L-.38,.0 M.36,-.3 L.4,.0 M-.24,-.18 L-.06,-.18", null, 0.04);
  disc(c, 1.67, -0.38, 0.1, "#fff3b0", 0.05);
  shape(c, "M1.7,-.16 L1.96,-.16 L1.96,.02 L1.7,.02 Z", "#c9ced4", 0.05);
  shape(c, "M.8,-.7 L.86,-.92 L1.2,-.88 L1.26,-.65 Z", "#c9ced4", 0.05); // blower
  shape(c, "M.96,-.9 L.96,-.68 M1.08,-.89 L1.08,-.67", null, 0.03);
  p.wheels.forEach((w, i) => wheel(c, w, v.wheels[i].r, "offroad", "#ffb81f"));
}

const RALLY =
  "M-1.76,-.18 Q-1.76,-.4 -1.4,-.45 L-.74,-.46 Q-.66,-.18 -.5,-.18 L.32,-.18 Q.42,-.2 .5,-.46 Q1.3,-.42 1.72,-.14 Q1.88,-.02 1.86,.2 L1.82,.33 L1.59,.33 A.49,.49 0 0 0 .61,.33 L-.56,.33 A.49,.49 0 0 0 -1.54,.33 L-1.72,.33 Z";

function rally(c: Ctx, v: VehicleSpec, p: Pose) {
  shape(c, "M-1.4,-.4 L-1.5,-.82 M-1.15,-.42 L-1.25,-.82", null, 0.08);
  shape(c, "M-1.86,-.98 L-1.0,-.84 L-1.0,-.76 L-1.84,-.86 Z", "#10807a", 0.05);
  shape(c, "M.5,-.44 L.24,-.86 L.33,-.88 L.68,-.42 Z", "rgba(190,230,245,.75)", 0.05);
  shape(c, "M-.7,-.1 L-.62,-.66 Q-.54,-.74 -.46,-.66 L-.4,-.05 Z", "#26262b", 0.05);
  torso(c, [-0.3, -0.05], p.head, v.head.r, "#d3342b", [0.2, -0.38], "#d3342b", p.dead);
  shape(c, "M.13,-.52 L.28,-.26", null, 0.06);
  headArt(c, p.head, v.head.r, "racer", p.dead);
  p.wheels.forEach((w, i) => spring(c, v.wheels[i].x, -0.1, w.x, w.y, "#ffcb2e", 0.08));
  bodywork(c, RALLY, "#16a69c", "#69d8cf", "#0c6f69", -0.47, 0.34, () => {
    c.fillStyle = "#fff4dc";
    c.fillRect(-2, -0.1, 4, 0.12);
    c.fillStyle = "#f58a1f";
    c.fillRect(-2, 0.02, 4, 0.05);
  });
  disc(c, -0.08, 0.06, 0.18, "#fff", 0.04);
  c.fillStyle = INK;
  c.fill(P("M-.15,-.04 L.02,-.04 L.02,.0 L-.06,.17 L-.12,.17 L-.04,.0 L-.15,.0 Z"));
  shape(c, "M-.5,-.18 L-.42,.33 M.32,-.18 L.36,.33", null, 0.03);
  shape(c, "M1.5,-.24 Q1.7,-.2 1.78,-.04 L1.58,-.08 Z", "#fff3b0", 0.045);
  shape(c, "M-1.74,-.22 L-1.6,-.22 L-1.6,-.08 L-1.76,-.08 Z", "#ff4a35", 0.04);
  shape(c, "M1.55,.33 L1.95,.33 L1.9,.24", null, 0.07);
  shape(c, "M-1.7,.28 L-1.92,.3", null, 0.1, "#999");
  p.wheels.forEach((w, i) => wheel(c, w, v.wheels[i].r, "slick", "#f1ede2"));
}

function rover(c: Ctx, v: VehicleSpec, p: Pose) {
  // Dish antenna
  tube(c, [[-1.25, -0.4], [-1.25, -1.2]], 0.05, "#c9ced4");
  shape(c, "M-1.62,-1.5 Q-1.5,-1.05 -1.02,-1.12 Z", "#eef1f6", 0.05);
  shape(c, "M-1.3,-1.28 L-1.5,-1.12", null, 0.04);
  disc(c, -1.4, -1.42, 0.05, "#ff4a35", 0.03);
  // Backpack and seat
  shape(c, "M-.62,-.15 L-.62,-.74 L-.34,-.74 L-.3,-.15 Z", "#cfd5e0", 0.05);
  torso(c, [-0.2, -0.18], p.head, v.head.r, "#f4f6fa", [0.38, -0.44], "#f4f6fa", p.dead);
  tube(c, [[-0.2, -0.2], [0.22, -0.32], [0.3, -0.08]], 0.18, "#e3e7ef");
  headArt(c, p.head, v.head.r, "space", p.dead);
  tube(c, [[0.52, -0.15], [0.4, -0.46]], 0.05, "#3a4152");
  // Rocker suspension
  p.wheels.forEach((w, i) => {
    tube(c, [[v.wheels[i].x * 0.72, 0.05], [w.x, w.y]], 0.08, "#aeb6c4");
    spring(c, v.wheels[i].x * 0.9 + 0.12, 0.05, w.x + 0.05, w.y - 0.05, "#6ec6ff", 0.07);
  });
  bodywork(c, "M-1.56,-.14 L1.5,-.14 Q1.62,-.1 1.56,.04 L1.38,.2 L-1.38,.2 L-1.56,.05 Z", "#eceff5", "#ffffff", "#b4bccb", -0.14, 0.2, () => {
    c.fillStyle = "#f58a1f";
    c.fillRect(-2, -0.0, 4, 0.06);
  });
  // Gold-foil equipment
  shape(c, "M-1.5,-.46 L-.78,-.46 L-.74,-.14 L-1.52,-.14 Z", "#e0a92e", 0.05);
  shape(c, "M-1.5,-.3 L-1.3,-.44 L-1.12,-.2 L-.94,-.42 L-.78,-.24", null, 0.03, "#fff0a8");
  shape(c, "M.78,-.14 L.84,-.42 L1.3,-.42 L1.42,-.14 Z", "#4d84c4", 0.05);
  shape(c, "M.96,-.4 L.92,-.16 M1.14,-.4 L1.16,-.16 M.82,-.28 L1.36,-.28", null, 0.025, "#bfe0ff");
  disc(c, 1.5, -0.02, 0.08, "#fff3b0", 0.04);
  p.wheels.forEach((w, i) => wheel(c, w, v.wheels[i].r, "mesh", "#e0a92e"));
}

const ART: Record<string, (c: Ctx, v: VehicleSpec, p: Pose) => void> = { jeep, bike, monster, rally, rover };

export function drawVehicle(c: Ctx, v: VehicleSpec, p: Pose) {
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  ART[v.id](c, v, p);
  c.restore();
}

/** Where exhaust smoke leaves each vehicle (chassis space, y down). */
export const EXHAUST: Record<string, [number, number]> = {
  jeep: [-1.8, 0.3],
  bike: [-0.9, -0.12],
  monster: [-1.8, -0.1],
  rally: [-1.95, 0.3],
  rover: [-1.6, 0],
};
