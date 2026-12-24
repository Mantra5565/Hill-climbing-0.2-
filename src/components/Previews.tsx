import { useEffect, useRef } from "react";
import type { StageSpec, VehicleSpec } from "../game/config";
import { drawVehicle, restPose } from "../game/drawVehicle";
import { drawBackdrop, drawGround, drawProps, worldTransform, type View } from "../game/drawWorld";
import { Terrain } from "../game/terrain";

function useCanvas(paint: (c: CanvasRenderingContext2D, w: number, h: number, dpr: number) => void, key: string) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      el.width = w * dpr;
      el.height = h * dpr;
      paint(el.getContext("2d")!, w, h, dpr);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
    // The painter only depends on the item identified by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ref;
}

export function StagePreview({ stage }: { stage: StageSpec }) {
  const ref = useCanvas((c, w, h, dpr) => {
    const terrain = new Terrain(stage);
    const x = 62;
    const v: View = { w, h, dpr, t: 0, x, y: terrain.heightAt(x), ox: w / 2, oy: h * 0.7, scale: h / 9 };
    drawBackdrop(c, v, stage);
    worldTransform(c, v);
    drawProps(c, v, stage, terrain, 0);
    drawGround(c, v, stage, terrain);
  }, stage.id);
  return <canvas ref={ref} aria-hidden className="block h-full w-full" />;
}

export function VehiclePreview({ vehicle }: { vehicle: VehicleSpec }) {
  const ref = useCanvas((c, w, h, dpr) => {
    const top = vehicle.head.y + 0.45;
    const bottom = Math.max(...vehicle.wheels.map((wh) => wh.r - wh.y)) + 0.1;
    const s = Math.min(w / 4.3, h / (top + bottom));
    c.setTransform(s * dpr, 0, 0, s * dpr, (w / 2) * dpr, (h - bottom * s) * dpr);
    c.clearRect(-9, -9, 18, 18);
    drawVehicle(c, vehicle, restPose(vehicle));
  }, vehicle.id);
  return <canvas ref={ref} aria-hidden className="block h-full w-full" />;
}
