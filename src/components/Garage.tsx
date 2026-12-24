import { useEffect, useRef, useState } from "react";
import {
  MAX_LEVEL,
  SPECIAL_NAME,
  STAGES,
  stageById,
  upgradeCost,
  VEHICLES,
  vehicleById,
  type PartKey,
} from "../game/config";
import { levelsFor, type Save } from "../game/save";
import { cn } from "../utils/cn";
import { CoinIcon, LockIcon, PartIcon, SoundIcon } from "./icons";
import { StagePreview, VehiclePreview } from "./Previews";

type Tab = "stage" | "vehicle" | "tune";
const TABS: { id: Tab; label: string }[] = [
  { id: "stage", label: "Stage" },
  { id: "vehicle", label: "Vehicle" },
  { id: "tune", label: "Tune" },
];
const PARTS: PartKey[] = ["engine", "suspension", "tires", "special"];
const PART_NAME: Record<PartKey, string> = { engine: "Engine", suspension: "Suspension", tires: "Tires", special: "" };

interface Props {
  save: Save;
  stage: string;
  vehicle: string;
  onStage: (id: string) => void;
  onVehicle: (id: string) => void;
  onBuyStage: () => void;
  onBuyVehicle: () => void;
  onUpgrade: (part: PartKey) => void;
  onStart: () => void;
  onMute: () => void;
  onPanel: (height: number) => void;
}

const money = (n: number) => n.toLocaleString("en-US");

export function Garage(p: Props) {
  const [tab, setTab] = useState<Tab>("vehicle");
  const panel = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const { onPanel, save } = p;

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onPanel(el.offsetHeight));
    ro.observe(el);
    onPanel(el.offsetHeight);
    return () => ro.disconnect();
  }, [onPanel]);

  useEffect(() => {
    row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);

  const stage = stageById(p.stage);
  const vehicle = vehicleById(p.vehicle);
  const stageOwned = save.stages.includes(stage.id);
  const vehicleOwned = save.vehicles.includes(vehicle.id);
  const levels = levelsFor(save, vehicle.id);

  // The main button always deals with whatever is stopping you from driving.
  const need = !vehicleOwned && (tab !== "stage" || stageOwned) ? vehicle : !stageOwned ? stage : null;
  const short = need ? need.price - save.coins : 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
      <header className="flex items-start justify-between gap-3 p-3 sm:p-5 short:p-3">
        <h1 className="ink-text font-display text-3xl leading-[0.85] text-white sm:text-5xl short:text-3xl">
          Throttle
          <br />
          <span className="text-sign">Hill</span>
        </h1>
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex h-11 items-center gap-2 rounded-lg bg-tyre px-3 font-display text-xl text-sign tabular-nums" aria-label={`${money(save.coins)} coins`}>
            <CoinIcon className="h-6 w-6" />
            {money(save.coins)}
          </div>
          <button type="button" onClick={p.onMute} aria-label={save.muted ? "Turn sound on" : "Turn sound off"} className="hud-btn">
            <SoundIcon off={save.muted} />
          </button>
        </div>
      </header>

      <div ref={panel} className="pointer-events-auto bg-tyre text-white">
        <div className="mx-auto flex max-w-6xl items-stretch gap-1 px-2 pt-2 sm:gap-2 sm:px-4">
          <div role="tablist" aria-label="Garage" className="flex flex-1 gap-1 sm:flex-none">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "min-h-12 flex-1 rounded-lg px-2 font-display text-lg transition-colors sm:flex-none sm:px-6 sm:text-xl",
                  tab === t.id ? "bg-tread text-sign" : "text-white/75 hover:text-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="hidden min-w-0 flex-1 items-center justify-end truncate pr-3 text-sm text-white/75 md:flex">
            {tab === "stage" ? `Best on ${stage.name}: ${save.best[stage.id] ?? 0}m` : vehicle.blurb}
          </p>
          {need ? (
            <button type="button" disabled={short > 0} onClick={need === vehicle ? p.onBuyVehicle : p.onBuyStage} className="go-btn bg-sign text-ink [--lip:#b27a00]">
              {short > 0 ? (
                <span className="text-base leading-tight sm:text-lg">
                  Need {money(short)}
                  <span className="hidden sm:inline"> more</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5">Buy</span>
              )}
            </button>
          ) : (
            <button type="button" onClick={p.onStart} className="go-btn bg-go text-ink [--lip:#3f7d1d]">
              Start
            </button>
          )}
        </div>

        <div ref={row} role="tabpanel" className="card-row mx-auto flex max-w-6xl gap-2.5 overflow-x-auto px-2 py-3 sm:px-4 short:py-2">
          {tab === "stage" &&
            STAGES.map((s) => {
              const owned = save.stages.includes(s.id);
              return (
                <button key={s.id} type="button" aria-pressed={s.id === stage.id} onClick={() => p.onStage(s.id)} className="card">
                  <span className="block min-h-0 flex-1 overflow-hidden rounded-md">
                    <StagePreview stage={s} />
                  </span>
                  <CardFoot name={s.name} owned={owned} price={s.price} note={save.best[s.id] ? `${save.best[s.id]}m` : "New"} />
                </button>
              );
            })}
          {tab === "vehicle" &&
            VEHICLES.map((v) => (
              <button key={v.id} type="button" aria-pressed={v.id === vehicle.id} onClick={() => p.onVehicle(v.id)} className="card">
                <span className="block min-h-0 flex-1 overflow-hidden rounded-md bg-[#8fb7c9] pt-1">
                  <VehiclePreview vehicle={v} />
                </span>
                <CardFoot name={v.name} owned={save.vehicles.includes(v.id)} price={v.price} />
              </button>
            ))}
          {tab === "tune" &&
            PARTS.map((part) => {
              const level = levels[part];
              const cost = upgradeCost(vehicle, level);
              const max = level >= MAX_LEVEL;
              const name = part === "special" ? SPECIAL_NAME[vehicle.special] : PART_NAME[part];
              const blocked = !vehicleOwned || max || cost > save.coins;
              return (
                <button
                  key={part}
                  type="button"
                  disabled={blocked}
                  onClick={() => p.onUpgrade(part)}
                  aria-label={`${name}, level ${level} of ${MAX_LEVEL}. ${max ? "Fully upgraded" : `Upgrade for ${money(cost)} coins`}`}
                  className="card tune-card"
                >
                  <span className="flex min-h-0 flex-1 items-center gap-3 px-1.5">
                    <span className={cn("h-10 w-10 shrink-0 sm:h-12 sm:w-12 short:h-9 short:w-9", vehicleOwned ? "text-sign" : "text-white/50")}>
                      <PartIcon part={part} special={vehicle.special} />
                    </span>
                    <span className="min-w-0 text-left">
                      <span className="block font-display text-lg leading-tight">{name}</span>
                      <span className="block text-sm text-white/75">
                        Level {level}/{MAX_LEVEL}
                      </span>
                    </span>
                  </span>
                  <span className="flex gap-0.5 px-1.5 pb-2" aria-hidden>
                    {Array.from({ length: MAX_LEVEL }, (_, i) => (
                      <span key={i} className={cn("h-1.5 flex-1 rounded-sm", i < level ? "bg-sign" : "bg-black/50")} />
                    ))}
                  </span>
                  <span
                    className={cn(
                      "flex h-9 items-center justify-center gap-1.5 rounded-md font-display text-lg tabular-nums",
                      blocked ? "bg-black/35 text-white/70" : "bg-sign text-ink",
                    )}
                  >
                    {!vehicleOwned ? (
                      "Buy vehicle first"
                    ) : max ? (
                      "Maxed out"
                    ) : (
                      <>
                        <CoinIcon /> {money(cost)}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}

function CardFoot({ name, owned, price, note }: { name: string; owned: boolean; price: number; note?: string }) {
  return (
    <span className="flex items-center justify-between gap-2 px-1 pt-1.5 text-left">
      <span className="truncate font-display text-base sm:text-lg short:text-base">{name}</span>
      {owned ? (
        note && <span className="shrink-0 text-sm text-white/75">{note}</span>
      ) : (
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-sign tabular-nums">
          <LockIcon />
          <span className="sr-only">Locked, costs</span>
          {money(price)}
        </span>
      )}
    </span>
  );
}
