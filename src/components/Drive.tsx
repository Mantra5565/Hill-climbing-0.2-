import { useEffect, useRef, useState, type RefObject } from "react";
import type { Game, RunResult } from "../game/game";
import { cn } from "../utils/cn";
import { CoinIcon, PauseIcon, SoundIcon } from "./icons";

type PedalKey = "gas" | "brake";

function Pedal({ kind, down, onChange }: { kind: PedalKey; down: boolean; onChange: (v: boolean) => void }) {
  const gas = kind === "gas";
  return (
    <button
      type="button"
      aria-label={gas ? "Gas" : "Brake and reverse"}
      tabIndex={-1}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onChange(true);
      }}
      onPointerUp={() => onChange(false)}
      onPointerCancel={() => onChange(false)}
      onLostPointerCapture={() => onChange(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={cn("pedal", gas ? "pedal-gas" : "pedal-brake")}
      data-down={down}
    >
      <svg viewBox={gas ? "0 0 90 130" : "0 0 120 110"} className="h-full w-full" aria-hidden>
        {gas ? (
          <>
            <path d="M22 6h46q10 0 11 10l6 96q0 14-14 14H19Q5 126 5 112l6-96Q12 6 22 6z" fill="#c4c9cf" stroke="#1f1613" strokeWidth="5" />
            <path d="M24 14h42q5 0 5 5l6 90q0 9-9 9H22q-9 0-9-9l6-90q0-5 5-5z" fill="#33363c" />
            {[26, 41, 56, 71].map((y) => (
              <path key={y} d={`M27 ${y}h36`} stroke="#8d949c" strokeWidth="6" strokeLinecap="round" />
            ))}
            <text x="45" y="103" textAnchor="middle" fontSize="22" fill="#fff" className="font-display">Gas</text>
          </>
        ) : (
          <>
            <path d="M16 6h88q11 0 11 11l-3 74q-1 13-13 13H21Q9 104 8 91L5 17Q5 6 16 6z" fill="#c4c9cf" stroke="#1f1613" strokeWidth="5" />
            <path d="M20 14h80q7 0 7 7l-3 66q0 9-9 9H25q-9 0-9-9l-3-66q0-7 7-7z" fill="#33363c" />
            {[27, 42, 57].map((y) => (
              <path key={y} d={`M27 ${y}h66`} stroke="#8d949c" strokeWidth="6" strokeLinecap="round" />
            ))}
            <text x="60" y="86" textAnchor="middle" fontSize="22" fill="#fff" className="font-display">Brake</text>
          </>
        )}
      </svg>
    </button>
  );
}

const GAS_KEYS = ["ArrowRight", "ArrowUp", "KeyD", "KeyW"];
const BRAKE_KEYS = ["ArrowLeft", "ArrowDown", "KeyA", "KeyS"];

export function Controls({ game, active, muted, onPause, onMute }: { game: RefObject<Game | null>; active: boolean; muted: boolean; onPause: () => void; onMute: () => void }) {
  const [down, setDown] = useState({ gas: false, brake: false });
  const [hint, setHint] = useState(true);
  const held = useRef(new Set<string>());

  const set = (k: PedalKey, v: boolean) => {
    if (game.current) game.current.input[k] = v;
    setDown((d) => (d[k] === v ? d : { ...d, [k]: v }));
    if (v) setHint(false);
  };

  useEffect(() => {
    if (!active) {
      held.current.clear();
      setDown({ gas: false, brake: false });
      return;
    }
    const sync = () => {
      set("gas", GAS_KEYS.some((k) => held.current.has(k)));
      set("brake", BRAKE_KEYS.some((k) => held.current.has(k)));
    };
    const onKey = (e: KeyboardEvent) => {
      if (!GAS_KEYS.includes(e.code) && !BRAKE_KEYS.includes(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.type === "keydown") held.current.add(e.code);
      else held.current.delete(e.code);
      sync();
    };
    const drop = () => {
      held.current.clear();
      sync();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", drop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <div className="pointer-events-none absolute inset-0 touch-none select-none">
      <div className="pointer-events-auto absolute right-3 top-3 flex gap-2">
        <button type="button" onClick={onMute} aria-label={muted ? "Turn sound on" : "Turn sound off"} className="hud-btn">
          <SoundIcon off={muted} />
        </button>
        <button type="button" onClick={onPause} aria-label="Pause" className="hud-btn">
          <PauseIcon />
        </button>
      </div>
      {hint && (
        <p className="ink-text absolute inset-x-4 top-[24%] text-center font-display text-xl text-white sm:text-2xl short:top-[27%]">
          <span className="touch-only">Hold the gas pedal to drive</span>
          <span className="keys-only">Hold → for gas, ← to brake. Tilt with them in the air.</span>
        </p>
      )}
      <Pedal kind="brake" down={down.brake} onChange={(v) => set("brake", v)} />
      <Pedal kind="gas" down={down.gas} onChange={(v) => set("gas", v)} />
    </div>
  );
}

/** Focuses the main action so Enter works straight away. */
function useAutoFocus() {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return ref;
}

export function PauseMenu({ onResume, onRestart, onGarage }: { onResume: () => void; onRestart: () => void; onGarage: () => void }) {
  const first = useAutoFocus();
  return (
    <div role="dialog" aria-modal="true" aria-label="Paused" className="absolute inset-0 grid place-items-center bg-black/55 p-4">
      <div className="w-full max-w-xs rounded-xl bg-tyre p-5 text-center text-white">
        <h2 className="mb-4 font-display text-4xl">Paused</h2>
        <div className="flex flex-col gap-3">
          <button ref={first} type="button" onClick={onResume} className="go-btn w-full bg-go text-ink [--lip:#3f7d1d]">Resume</button>
          <button type="button" onClick={onRestart} className="go-btn w-full bg-sign text-ink [--lip:#b27a00]">Restart</button>
          <button type="button" onClick={onGarage} className="go-btn w-full bg-tread text-white [--lip:#15161a]">Garage</button>
        </div>
      </div>
    </div>
  );
}

export function Results({ result, stageName, best, onRetry, onGarage }: { result: RunResult; stageName: string; best: number; onRetry: () => void; onGarage: () => void }) {
  const first = useAutoFocus();
  const crash = result.reason === "crash";
  return (
    <div role="dialog" aria-modal="true" aria-label="Run finished" className="absolute inset-0 overflow-y-auto bg-black/55">
      <div className="flex min-h-full flex-col items-center justify-center gap-5 p-4 sm:flex-row sm:gap-10 short:flex-row short:gap-6">
        {result.photo && (
          <figure className="photo-in w-full max-w-[17rem] shrink-0 rounded-sm bg-[#fbf8f0] p-2.5 pb-3 text-ink sm:max-w-sm short:max-w-[16rem]">
            <img src={result.photo} alt={crash ? "Snapshot of the crash" : "Snapshot of where the fuel ran out"} className="block aspect-[3/2] w-full bg-black object-cover" />
            <figcaption className="flex items-center justify-between gap-3 pt-2 font-display text-lg leading-tight">
              <span>
                {stageName}, {result.distance}m
              </span>
              <a href={result.photo} download={`throttle-hill-${result.distance}m.jpg`} className="flex min-h-11 items-center font-sans text-sm font-bold underline underline-offset-2">
                Save photo
              </a>
            </figcaption>
          </figure>
        )}
        <div className="w-full max-w-xs rounded-xl bg-tyre p-5 text-white short:p-4">
          <h2 className="font-display text-4xl leading-none short:text-3xl">{crash ? "Driver down" : "Out of fuel"}</h2>
          <p className="mt-2 font-display text-6xl leading-none tabular-nums text-sign short:text-4xl">{result.distance}m</p>
          <p className="mt-1.5 font-bold">{result.record ? "New record!" : `Best: ${best}m`}</p>
          <dl className="my-4 grid grid-cols-[1fr_auto] gap-y-1 tabular-nums short:my-2">
            <dt>Coins earned</dt>
            <dd className="flex items-center gap-1.5 font-bold text-sign">
              <CoinIcon /> {result.coins.toLocaleString("en-US")}
            </dd>
            <dt>Longest air time</dt>
            <dd className="text-right font-bold">{result.bestAir.toFixed(1)}s</dd>
            <dt>Flips</dt>
            <dd className="text-right font-bold">{result.flips}</dd>
          </dl>
          <div className="flex gap-3">
            <button ref={first} type="button" onClick={onRetry} className="go-btn flex-1 bg-go text-ink sm:min-w-0 [--lip:#3f7d1d]">Retry</button>
            <button type="button" onClick={onGarage} className="go-btn flex-1 bg-sign text-ink sm:min-w-0 [--lip:#b27a00]">Garage</button>
          </div>
        </div>
      </div>
    </div>
  );
}
