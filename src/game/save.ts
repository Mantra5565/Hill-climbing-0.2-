import { NO_UPGRADES, STAGES, VEHICLES, type Levels } from "./config";

export interface Save {
  coins: number;
  vehicles: string[];
  stages: string[];
  levels: Record<string, Levels>;
  best: Record<string, number>;
  vehicle: string;
  stage: string;
  muted: boolean;
}

const KEY = "throttle-hill-save-1";

export const freshSave = (): Save => ({
  coins: 400,
  vehicles: ["jeep"],
  stages: ["meadow"],
  levels: {},
  best: {},
  vehicle: "jeep",
  stage: "meadow",
  muted: false,
});

export function loadSave(): Save {
  const base = freshSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const s = { ...base, ...(JSON.parse(raw) as Partial<Save>) };
    if (!VEHICLES.some((v) => v.id === s.vehicle) || !s.vehicles.includes(s.vehicle)) s.vehicle = base.vehicle;
    if (!STAGES.some((v) => v.id === s.stage) || !s.stages.includes(s.stage)) s.stage = base.stage;
    return s;
  } catch {
    return base;
  }
}

export function storeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private mode or full storage: the game still works for this session.
  }
}

export const levelsFor = (s: Save, vehicle: string): Levels => ({ ...NO_UPGRADES, ...s.levels[vehicle] });
