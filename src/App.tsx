import { useCallback, useEffect, useRef, useState } from "react";
import { Controls, PauseMenu, Results } from "./components/Drive";
import { Garage } from "./components/Garage";
import { sound } from "./game/audio";
import { MAX_LEVEL, stageById, upgradeCost, vehicleById, type PartKey } from "./game/config";
import { Game, type Loadout, type RunResult } from "./game/game";
import { levelsFor, loadSave, storeSave, type Save } from "./game/save";

type Phase = "garage" | "drive" | "paused" | "over";

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const [save, setSave] = useState<Save>(loadSave);
  const [stage, setStage] = useState(save.stage);
  const [vehicle, setVehicle] = useState(save.vehicle);
  const [phase, setPhase] = useState<Phase>("garage");
  const [result, setResult] = useState<RunResult | null>(null);
  const saveRef = useRef(save);

  const update = useCallback((patch: Partial<Save>) => {
    saveRef.current = { ...saveRef.current, ...patch };
    storeSave(saveRef.current);
    setSave(saveRef.current);
  }, []);

  const loadout = useCallback((v: string, s: string): Loadout => {
    const cur = saveRef.current;
    return { vehicle: v, stage: s, levels: levelsFor(cur, v), best: cur.best[s] ?? 0, bank: cur.coins };
  }, []);

  /** Add a run's coins and distance to the save. */
  const bank = useCallback(
    (stageId: string, coins: number, distance: number) => {
      const cur = saveRef.current;
      update({
        coins: cur.coins + coins,
        best: { ...cur.best, [stageId]: Math.max(cur.best[stageId] ?? 0, Math.floor(distance)) },
      });
    },
    [update],
  );

  useEffect(() => {
    sound.setMuted(saveRef.current.muted);
    const g = new Game(canvas.current!, loadout(saveRef.current.vehicle, saveRef.current.stage));
    g.onOver = (r) => {
      bank(g.sim.stage.id, r.coins, r.distance);
      setResult(r);
      setPhase("over");
    };
    game.current = g;
    if (import.meta.env.DEV) (window as unknown as { game: Game }).game = g;
    return () => {
      g.destroy();
      game.current = null;
    };
  }, [bank, loadout]);

  const start = useCallback(() => {
    sound.unlock();
    sound.click();
    setResult(null);
    game.current?.start(loadout(vehicle, stage));
    setPhase("drive");
  }, [loadout, stage, vehicle]);

  const pause = useCallback(() => {
    game.current?.setPaused(true);
    setPhase("paused");
  }, []);

  const resume = useCallback(() => {
    game.current?.setPaused(false);
    setPhase("drive");
  }, []);

  // Leaving a run early still pays out what you collected.
  const quitRun = useCallback(() => {
    const s = game.current?.sim;
    if (s) bank(s.stage.id, s.coins, s.distance);
  }, [bank]);

  const toGarage = useCallback(() => {
    sound.click();
    game.current?.garage(loadout(vehicle, stage));
    setPhase("garage");
  }, [loadout, stage, vehicle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" && e.code !== "KeyP") return;
      if (phase === "drive") pause();
      else if (phase === "paused") resume();
    };
    const onHide = () => {
      if (document.hidden && phase === "drive") pause();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [phase, pause, resume]);

  const mute = () => {
    sound.unlock();
    sound.setMuted(!save.muted);
    update({ muted: !save.muted });
  };

  const pick = (v: string, s: string) => {
    sound.unlock();
    sound.click();
    setVehicle(v);
    setStage(s);
    game.current?.garage(loadout(v, s));
    const cur = saveRef.current;
    update({
      vehicle: cur.vehicles.includes(v) ? v : cur.vehicle,
      stage: cur.stages.includes(s) ? s : cur.stage,
    });
  };

  const buyVehicle = () => {
    const v = vehicleById(vehicle);
    if (save.coins < v.price || save.vehicles.includes(v.id)) return sound.deny();
    sound.buy();
    update({ coins: save.coins - v.price, vehicles: [...save.vehicles, v.id], vehicle: v.id });
  };

  const buyStage = () => {
    const s = stageById(stage);
    if (save.coins < s.price || save.stages.includes(s.id)) return sound.deny();
    sound.buy();
    update({ coins: save.coins - s.price, stages: [...save.stages, s.id], stage: s.id });
  };

  const upgrade = (part: PartKey) => {
    const levels = levelsFor(save, vehicle);
    const cost = upgradeCost(vehicleById(vehicle), levels[part]);
    if (levels[part] >= MAX_LEVEL || cost > save.coins) return sound.deny();
    sound.unlock();
    sound.buy();
    update({ coins: save.coins - cost, levels: { ...save.levels, [vehicle]: { ...levels, [part]: levels[part] + 1 } } });
    game.current?.garage(loadout(vehicle, stage));
  };

  const setPanel = useCallback((h: number) => {
    if (game.current) game.current.panelHeight = h;
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden bg-tyre">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" role="img" aria-label="Side view of your vehicle on the hills" />
      {phase === "garage" && (
        <Garage
          save={save}
          stage={stage}
          vehicle={vehicle}
          onStage={(id) => pick(vehicle, id)}
          onVehicle={(id) => pick(id, stage)}
          onBuyStage={buyStage}
          onBuyVehicle={buyVehicle}
          onUpgrade={upgrade}
          onStart={start}
          onMute={mute}
          onPanel={setPanel}
        />
      )}
      {(phase === "drive" || phase === "paused") && (
        <Controls game={game} active={phase === "drive"} muted={save.muted} onPause={pause} onMute={mute} />
      )}
      {phase === "paused" && (
        <PauseMenu
          onResume={resume}
          onRestart={() => {
            quitRun();
            start();
          }}
          onGarage={() => {
            quitRun();
            toGarage();
          }}
        />
      )}
      {phase === "over" && result && (
        <Results result={result} stageName={stageById(stage).name} best={save.best[stage] ?? 0} onRetry={start} onGarage={toGarage} />
      )}
    </main>
  );
}
