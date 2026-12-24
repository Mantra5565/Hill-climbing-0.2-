export type PartKey = "engine" | "suspension" | "tires" | "special";
export type Levels = Record<PartKey, number>;
export type SpecialKind = "4wd" | "air" | "downforce";

export const MAX_LEVEL = 10;
export const NO_UPGRADES: Levels = { engine: 0, suspension: 0, tires: 0, special: 0 };

export interface VehicleSpec {
  id: string;
  name: string;
  blurb: string;
  price: number;
  partCost: number;
  special: SpecialKind;
  /** Convex hulls in metres, y up, relative to the chassis origin. */
  hulls: [number, number][][];
  mass: number;
  com: [number, number];
  inertia: number;
  wheels: { x: number; y: number; r: number; mass: number; drive: number }[];
  hz: number;
  damping: number;
  torque: number;
  maxSpin: number;
  grip: number;
  airControl: number;
  head: { x: number; y: number; r: number };
  neck: [number, number];
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: "jeep",
    name: "Hill Jeep",
    blurb: "Soft springs, stubborn heart",
    price: 0,
    partCost: 350,
    special: "4wd",
    hulls: [
      [[-1.5, -0.28], [1.5, -0.28], [1.54, 0.12], [1.2, 0.3], [0.46, 0.38], [-1.5, 0.34]],
    ],
    mass: 2.1,
    com: [0.02, -0.18],
    inertia: 1.55,
    wheels: [
      { x: -0.9, y: -0.5, r: 0.42, mass: 0.32, drive: 1 },
      { x: 0.95, y: -0.5, r: 0.42, mass: 0.32, drive: 0 },
    ],
    hz: 2.5,
    damping: 0.42,
    torque: 6.4,
    maxSpin: 33,
    grip: 1.25,
    airControl: 4.2,
    head: { x: -0.2, y: 0.94, r: 0.29 },
    neck: [-0.24, 0.6],
  },
  {
    id: "bike",
    name: "Dirt Bike",
    blurb: "Light, twitchy, loves a backflip",
    price: 7500,
    partCost: 600,
    special: "air",
    hulls: [
      [[-0.9, 0.42], [-0.35, 0.05], [0.0, -0.28], [0.3, -0.2], [0.58, 0.4], [0.45, 0.6]],
    ],
    mass: 1.35,
    com: [0.02, -0.12],
    inertia: 0.85,
    wheels: [
      { x: -0.76, y: -0.42, r: 0.42, mass: 0.22, drive: 1 },
      { x: 0.82, y: -0.42, r: 0.42, mass: 0.22, drive: 0 },
    ],
    hz: 2.8,
    damping: 0.45,
    torque: 5.4,
    maxSpin: 40,
    grip: 1.45,
    airControl: 6.2,
    head: { x: 0.17, y: 1.28, r: 0.27 },
    neck: [0.08, 0.98],
  },
  {
    id: "monster",
    name: "Monster Truck",
    blurb: "Rolls over what others climb",
    price: 24000,
    partCost: 1100,
    special: "4wd",
    hulls: [
      [[-1.72, 0.02], [1.76, 0.02], [1.78, 0.3], [1.5, 0.58], [0.5, 0.68], [-1.72, 0.66]],
    ],
    mass: 3.6,
    com: [0.05, -0.15],
    inertia: 3.6,
    wheels: [
      { x: -1.15, y: -0.7, r: 0.75, mass: 0.75, drive: 1 },
      { x: 1.2, y: -0.7, r: 0.75, mass: 0.75, drive: 0.35 },
    ],
    hz: 2.2,
    damping: 0.4,
    torque: 20,
    maxSpin: 19.5,
    grip: 1.5,
    airControl: 3.6,
    head: { x: -0.1, y: 1.27, r: 0.3 },
    neck: [-0.14, 0.92],
  },
  {
    id: "rally",
    name: "Rally Roadster",
    blurb: "Fastest thing on the mountain",
    price: 60000,
    partCost: 1900,
    special: "downforce",
    hulls: [
      [[-1.72, -0.3], [1.78, -0.3], [1.84, -0.1], [1.6, 0.16], [0.5, 0.44], [-1.4, 0.44], [-1.75, 0.2]],
    ],
    mass: 2.5,
    com: [0.05, -0.22],
    inertia: 2.5,
    wheels: [
      { x: -1.05, y: -0.34, r: 0.42, mass: 0.34, drive: 1 },
      { x: 1.1, y: -0.34, r: 0.42, mass: 0.34, drive: 0.6 },
    ],
    hz: 3.3,
    damping: 0.55,
    torque: 9.5,
    maxSpin: 50,
    grip: 1.6,
    airControl: 4,
    head: { x: -0.15, y: 0.95, r: 0.28 },
    neck: [-0.18, 0.62],
  },
  {
    id: "rover",
    name: "Moon Rover",
    blurb: "Six-wheel grip from another world",
    price: 120000,
    partCost: 2800,
    special: "4wd",
    hulls: [
      [[-1.35, -0.2], [1.35, -0.2], [1.55, 0.12], [1.4, 0.3], [-1.5, 0.45], [-1.55, 0.1]],
    ],
    mass: 2.6,
    com: [0, -0.22],
    inertia: 2.5,
    wheels: [
      { x: -1.2, y: -0.52, r: 0.43, mass: 0.28, drive: 0.7 },
      { x: 0, y: -0.52, r: 0.43, mass: 0.28, drive: 0.5 },
      { x: 1.2, y: -0.52, r: 0.43, mass: 0.28, drive: 0.5 },
    ],
    hz: 2.6,
    damping: 0.5,
    torque: 9.5,
    maxSpin: 38,
    grip: 1.9,
    airControl: 4.4,
    head: { x: -0.05, y: 1.05, r: 0.33 },
    neck: [-0.1, 0.68],
  },
];

export interface StageSpec {
  id: string;
  name: string;
  price: number;
  gravity: number;
  friction: number;
  /** Fuel seconds in a full tank while driving. */
  tank: number;
  terrain: {
    seed: number;
    amp0: number;
    amp1: number;
    growth: number;
    long: number;
    short: number;
    bump: number;
    maxSlope: number;
  };
  look: {
    sky: [string, string, string];
    far: string;
    farCap: string;
    mid: string;
    near: string;
    top: string;
    topLight: string;
    topDark: string;
    soil: string;
    soilDark: string;
    pebble: string;
    dust: string;
    backdrop: "hills" | "mesas" | "peaks" | "craters" | "volcano";
    props: "meadow" | "desert" | "snow" | "moon" | "lava";
    weather: "none" | "snow" | "embers" | "stars";
  };
}

export const STAGES: StageSpec[] = [
  {
    id: "meadow",
    name: "Countryside",
    price: 0,
    gravity: 10,
    friction: 0.95,
    tank: 30,
    terrain: { seed: 11, amp0: 3.2, amp1: 19, growth: 800, long: 25, short: 10, bump: 0.05, maxSlope: 0.95 },
    look: {
      sky: ["#3fa9e8", "#8fd3f5", "#e3f6f4"],
      far: "#8cc6b8",
      farCap: "#a5d6c6",
      mid: "#6db36f",
      near: "#4c9a4b",
      top: "#79c62f",
      topLight: "#b2ea55",
      topDark: "#3f7d1d",
      soil: "#a8683a",
      soilDark: "#7d4826",
      pebble: "#c98d58",
      dust: "#9a7046",
      backdrop: "hills",
      props: "meadow",
      weather: "none",
    },
  },
  {
    id: "desert",
    name: "Desert",
    price: 5000,
    gravity: 10,
    friction: 0.8,
    tank: 30,
    terrain: { seed: 27, amp0: 4.2, amp1: 24, growth: 850, long: 32, short: 13, bump: 0.05, maxSlope: 0.95 },
    look: {
      sky: ["#e88d3c", "#f8c56b", "#fdeab4"],
      far: "#dd9155",
      farCap: "#e8a467",
      mid: "#cf7a42",
      near: "#dba052",
      top: "#f2c863",
      topLight: "#ffe59a",
      topDark: "#bd8433",
      soil: "#d1954a",
      soilDark: "#a86a30",
      pebble: "#e9b76e",
      dust: "#e3bd76",
      backdrop: "mesas",
      props: "desert",
      weather: "none",
    },
  },
  {
    id: "arctic",
    name: "Arctic",
    price: 15000,
    gravity: 10,
    friction: 0.42,
    tank: 32,
    terrain: { seed: 43, amp0: 3, amp1: 15, growth: 900, long: 29, short: 12, bump: 0.03, maxSlope: 0.7 },
    look: {
      sky: ["#4d7fb5", "#9cc6e4", "#e9f1f7"],
      far: "#7ea3c6",
      farCap: "#f4faff",
      mid: "#a9c8df",
      near: "#c5dcea",
      top: "#f7fcff",
      topLight: "#ffffff",
      topDark: "#9cc4dd",
      soil: "#6c9cc0",
      soilDark: "#48759b",
      pebble: "#9cc7e2",
      dust: "#ffffff",
      backdrop: "peaks",
      props: "snow",
      weather: "snow",
    },
  },
  {
    id: "moon",
    name: "Moon",
    price: 40000,
    gravity: 3.4,
    friction: 0.8,
    tank: 38,
    terrain: { seed: 71, amp0: 3.4, amp1: 17, growth: 800, long: 28, short: 9, bump: 0.07, maxSlope: 1.0 },
    look: {
      sky: ["#05070f", "#10162a", "#29304a"],
      far: "#3c435c",
      farCap: "#4d5570",
      mid: "#535a72",
      near: "#6a7085",
      top: "#c3c6cf",
      topLight: "#eceef3",
      topDark: "#80859a",
      soil: "#8b8fa0",
      soilDark: "#5e6376",
      pebble: "#a9adbb",
      dust: "#c9ccd6",
      backdrop: "craters",
      props: "moon",
      weather: "stars",
    },
  },
  {
    id: "volcano",
    name: "Volcano",
    price: 90000,
    gravity: 11,
    friction: 1,
    tank: 30,
    terrain: { seed: 97, amp0: 3.6, amp1: 17, growth: 700, long: 23, short: 8, bump: 0.08, maxSlope: 1.0 },
    look: {
      sky: ["#2a1024", "#8c2a2a", "#f08a3c"],
      far: "#642534",
      farCap: "#ff7a2a",
      mid: "#471a28",
      near: "#2b121b",
      top: "#5b4a4d",
      topLight: "#8b7473",
      topDark: "#e2531f",
      soil: "#3b2a2f",
      soilDark: "#261a1f",
      pebble: "#ff6a22",
      dust: "#6e5a5a",
      backdrop: "volcano",
      props: "lava",
      weather: "embers",
    },
  },
];

export const vehicleById = (id: string) => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
export const stageById = (id: string) => STAGES.find((s) => s.id === id) ?? STAGES[0];

export interface Tuned {
  torque: number;
  maxSpin: number;
  hz: number;
  damping: number;
  grip: number;
  frontShare: number;
  air: number;
  downforce: number;
}

export function tune(v: VehicleSpec, l: Levels): Tuned {
  return {
    torque: v.torque * (1 + l.engine * 0.12),
    maxSpin: v.maxSpin * (1 + l.engine * 0.055),
    hz: v.hz * (1 + l.suspension * 0.05),
    damping: v.damping + l.suspension * 0.035,
    grip: v.grip * (1 + l.tires * 0.11),
    frontShare: v.special === "4wd" ? l.special * 0.09 : 0,
    air: v.airControl * (1 + l.suspension * 0.02 + (v.special === "air" ? l.special * 0.1 : 0)),
    downforce: v.special === "downforce" ? 0.006 + l.special * 0.004 : 0,
  };
}

export const upgradeCost = (v: VehicleSpec, level: number) =>
  Math.round((v.partCost * Math.pow(1.42, level)) / 50) * 50;

/** Distance (m) at which run level `n` (1-based) is completed. */
export const levelEnd = (n: number) => 100 * n + 25 * n * (n - 1);

export const SPECIAL_NAME: Record<SpecialKind, string> = {
  "4wd": "4WD",
  air: "Air Control",
  downforce: "Downforce",
};
