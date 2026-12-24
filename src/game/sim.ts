import {
  Chain,
  Circle,
  Edge,
  Polygon,
  RevoluteJoint,
  Vec2,
  WheelJoint,
  World,
  type Body,
  type Fixture,
} from "planck";
import { levelEnd, tune, type Levels, type StageSpec, type Tuned, type VehicleSpec } from "./config";
import { Terrain, type Pickup } from "./terrain";

export interface Input {
  gas: boolean;
  brake: boolean;
}

export type SimEvent =
  | { type: "coin"; x: number; y: number; value: number }
  | { type: "fuel"; x: number; y: number }
  | { type: "land"; force: number }
  | { type: "air"; seconds: number; bonus: number }
  | { type: "flip"; back: boolean; bonus: number }
  | { type: "neckflip"; bonus: number }
  | { type: "level"; level: number; bonus: number }
  | { type: "crash" }
  | { type: "empty" };

export type EndReason = "crash" | "fuel";

export interface WheelState {
  body: Body;
  joint: WheelJoint;
  r: number;
  drive: number;
  contacts: number;
  slip: number;
}

const CHUNK = 50; // terrain samples per physics body
export const STEP = 1 / 120;

export class Sim {
  readonly world: World;
  readonly terrain: Terrain;
  readonly chassis: Body;
  readonly head: Body;
  readonly wheels: WheelState[] = [];
  pickups: Pickup[] = [];
  events: SimEvent[] = [];

  fuel = 1;
  coins = 0;
  distance = 0;
  level = 1;
  time = 0;
  rpm = 0;
  flips = 0;
  bestAir = 0;
  airTime = 0;
  throttle = 0;
  dead = false;
  over: EndReason | null = null;

  private readonly tuned: Tuned;
  private readonly neck: RevoluteJoint;
  private chunks = new Map<number, Body>();
  private hullContacts = 0;
  private spin = 0;
  private airFlips = 0;
  private groundTime = 0;
  private endTimer = 0;
  private emptyTime = 0;
  private started = false;
  private fallSpeed = 0;
  private headHit = false;

  constructor(
    readonly vehicle: VehicleSpec,
    readonly stage: StageSpec,
    levels: Levels,
  ) {
    this.tuned = tune(vehicle, levels);
    this.world = new World({ gravity: new Vec2(0, -stage.gravity) });
    this.terrain = new Terrain(stage);

    const wall = this.world.createBody();
    wall.createFixture({ shape: new Edge(new Vec2(-13, -5), new Vec2(-13, 60)), friction: 0 });

    const lowest = Math.min(...vehicle.wheels.map((w) => w.y - w.r));
    const y0 = -lowest + 0.35;
    const part = { filterGroupIndex: -1 };

    this.chassis = this.world.createBody({ type: "dynamic", position: new Vec2(0, y0), linearDamping: 0.03, angularDamping: 0.35 });
    for (const hull of vehicle.hulls) {
      this.chassis.createFixture({
        shape: new Polygon(hull.map(([x, y]) => new Vec2(x, y))),
        density: 1,
        friction: 0.35,
        restitution: 0.05,
        userData: "hull",
        ...part,
      });
    }
    const com = new Vec2(vehicle.com[0], vehicle.com[1]);
    this.chassis.setMassData({
      mass: vehicle.mass,
      center: com,
      I: vehicle.inertia + vehicle.mass * Vec2.lengthSquared(com),
    });

    for (const w of vehicle.wheels) {
      const body = this.world.createBody({ type: "dynamic", position: new Vec2(w.x, y0 + w.y), angularDamping: 0.2 });
      const state = { body, r: w.r, drive: w.drive, contacts: 0, slip: 0 } as WheelState;
      body.createFixture({
        shape: new Circle(w.r),
        density: w.mass / (Math.PI * w.r * w.r),
        friction: this.tuned.grip,
        restitution: 0.08,
        userData: state,
        ...part,
      });
      state.joint = this.world.createJoint(
        new WheelJoint(
          {
            enableMotor: true,
            motorSpeed: 0,
            maxMotorTorque: 0.2,
            frequencyHz: this.tuned.hz,
            dampingRatio: this.tuned.damping,
          },
          this.chassis,
          body,
          body.getPosition(),
          new Vec2(0, 1),
        ),
      )!;
      this.wheels.push(state);
    }

    const h = vehicle.head;
    this.head = this.world.createBody({ type: "dynamic", position: new Vec2(h.x, y0 + h.y), angularDamping: 0.5 });
    this.head.createFixture({ shape: new Circle(h.r * 0.92), density: 0.12 / (Math.PI * h.r * h.r), friction: 0.5, userData: "head", ...part });
    this.neck = this.world.createJoint(
      new RevoluteJoint(
        { enableLimit: true, lowerAngle: -0.4, upperAngle: 0.4 },
        this.chassis,
        this.head,
        new Vec2(vehicle.neck[0], y0 + vehicle.neck[1]),
      ),
    )!;

    this.world.on("begin-contact", (c) => this.onContact(c.getFixtureA(), c.getFixtureB(), 1));
    this.world.on("end-contact", (c) => this.onContact(c.getFixtureA(), c.getFixtureB(), -1));
    this.stream();
  }

  private onContact(a: Fixture, b: Fixture, delta: number) {
    for (const f of [a, b]) {
      const tag = f.getUserData();
      if (tag === "hull") this.hullContacts += delta;
      else if (tag === "head") this.headHit ||= delta > 0;
      else if (tag) (tag as WheelState).contacts += delta;
    }
  }

  /** Keep collision chunks and pickups loaded around the vehicle. */
  private stream() {
    const x = this.chassis.getPosition().x;
    const size = CHUNK * Terrain.DX;
    const mid = Math.floor((x - Terrain.X0) / size);
    for (let c = Math.max(0, mid - 1); c <= mid + 2; c++) {
      if (this.chunks.has(c)) continue;
      const at = (i: number) => new Vec2(Terrain.X0 + i * Terrain.DX, this.terrain.sample(i));
      const first = c * CHUNK;
      const pts: Vec2[] = [];
      for (let i = 0; i <= CHUNK; i++) pts.push(at(first + i));
      const chain = new Chain(pts, false);
      chain.setPrevVertex(at(first - 1).x < Terrain.X0 ? new Vec2(Terrain.X0 - 1, pts[0].y) : at(first - 1));
      chain.setNextVertex(at(first + CHUNK + 1));
      const body = this.world.createBody();
      body.createFixture({ shape: chain, friction: this.stage.friction });
      this.chunks.set(c, body);
    }
    for (const [c, body] of this.chunks) {
      if (Math.abs(c - mid) > 3) {
        this.world.destroyBody(body);
        this.chunks.delete(c);
      }
    }
    this.pickups.push(...this.terrain.takePickups(x + 70));
  }

  get airborne() {
    return this.hullContacts <= 0 && this.wheels.every((w) => w.contacts <= 0);
  }

  get speed() {
    return this.chassis.getLinearVelocity().length();
  }

  step(input: Input) {
    if (this.over) return;
    const dt = STEP;
    const t = this.tuned;
    const alive = !this.dead && this.fuel > 0;
    const gas = alive && input.gas;
    const brake = !this.dead && !gas && input.brake;
    this.started ||= input.gas || input.brake;
    this.time += dt;

    const c = this.chassis;
    const forward = Vec2.dot(c.getLinearVelocity(), c.getWorldVector(new Vec2(1, 0)));
    let driven = 0;
    let driveSum = 0;

    // Ease off the engine as the nose lifts, so wheelies are tense rather than instant.
    const px = c.getPosition().x;
    const slope = Math.atan((this.terrain.heightAt(px + 0.8) - this.terrain.heightAt(px - 0.8)) / 1.6);
    const pitch = Math.atan2(Math.sin(c.getAngle() - slope), Math.cos(c.getAngle() - slope));
    const lift = this.airborne ? 0 : Math.min(0.75, Math.max(0, (pitch - 0.15) * 1.5));
    const power = t.torque * (0.4 + 0.06 * this.stage.gravity) * (1 - lift);
    let reaction = 0;

    this.wheels.forEach((w, i) => {
      // Progressive springs: stiffen sharply near full travel so the body never swallows the wheels.
      const travel = w.joint.getJointTranslation();
      const over = Math.max(0, travel - 0.1) / 0.1;
      w.joint.setSpringFrequencyHz(t.hz * (1 + Math.min(6, over * 2.2)));
      w.joint.setSpringDampingRatio(t.damping + Math.min(0.5, over * 0.25));
      const share = i === 0 ? w.drive : Math.min(1, w.drive + t.frontShare);
      const spin = -w.joint.getJointSpeed() / t.maxSpin;
      if (gas) {
        w.joint.setMotorSpeed(-t.maxSpin);
        const torque = share * power * (1 - 0.45 * Math.min(1, Math.max(0, spin)));
        w.joint.setMaxMotorTorque(torque);
        if (w.contacts > 0) reaction += torque;
      } else if (brake && forward > 0.8) {
        w.joint.setMotorSpeed(0);
        w.joint.setMaxMotorTorque(t.torque * 1.1);
      } else if (brake && alive) {
        w.joint.setMotorSpeed(t.maxSpin * 0.35);
        w.joint.setMaxMotorTorque(Math.max(share, 0.3) * t.torque * 0.8);
      } else {
        w.joint.setMotorSpeed(0);
        w.joint.setMaxMotorTorque(t.torque * (this.fuel > 0 ? 0.035 : 0.14));
      }
      driven += Math.abs(spin) * share;
      driveSum += share;
    });

    const airborne = this.airborne;
    if (reaction && pitch > -0.1) c.applyTorque(-reaction * 0.5, true);
    if (airborne) {
      const w = c.getAngularVelocity();
      const inertia = c.getInertia() + 1;
      if (gas && w < 5) c.applyTorque(t.air * inertia * 0.62, true);
      if (brake && w > -5) c.applyTorque(-t.air * inertia * 0.62, true);
      this.fallSpeed = Math.max(0, -c.getLinearVelocity().y);
    } else if (t.downforce) {
      const v = Math.max(0, forward);
      c.applyForceToCenter(c.getWorldVector(new Vec2(0, -v * v * t.downforce)), true);
    }

    // Springy neck: keeps the head up until the crash, then goes limp.
    if (!this.dead) {
      const torque = -2.4 * this.neck.getJointAngle() - 0.13 * this.neck.getJointSpeed();
      this.head.applyTorque(torque, true);
      c.applyTorque(-torque, true);
    }

    const before = c.getAngle();
    this.world.step(dt, 8, 4);
    this.trackAir(airborne, c.getAngle() - before, dt);

    const target = gas ? 0.35 + (0.65 * driven) / Math.max(0.01, driveSum) : 0.14 + (0.5 * driven) / Math.max(0.01, driveSum);
    this.rpm += ((this.dead || this.fuel <= 0 ? 0 : Math.min(1, target)) - this.rpm) * dt * 9;
    this.throttle += ((gas ? 1 : 0) - this.throttle) * dt * 12;

    for (const w of this.wheels) {
      const v = w.body.getLinearVelocity();
      const surface = w.body.getAngularVelocity() * w.r;
      w.slip = w.contacts > 0 ? Math.abs(surface + Math.sign(v.x || 1) * v.length()) : 0;
    }

    if (this.started && !this.dead) {
      this.fuel = Math.max(0, this.fuel - (dt / this.stage.tank) * (gas ? 1 : 0.7));
    }

    this.stream();
    if (!this.dead) {
      this.collect();
      this.distance = Math.max(this.distance, c.getPosition().x);
      if (this.distance >= levelEnd(this.level)) {
        const bonus = 50 + this.level * 50;
        this.level++;
        this.coins += bonus;
        this.events.push({ type: "level", level: this.level, bonus });
      }
    }
    this.checkEnd(dt);
  }

  private trackAir(airborne: boolean, turn: number, dt: number) {
    if (airborne) {
      this.airTime += dt;
      this.groundTime = 0;
      if (this.dead) return;
      this.spin += turn;
      if (Math.abs(this.spin) > (this.airFlips + 1) * Math.PI * 2 - 0.8) {
        this.airFlips++;
        this.flips++;
        const bonus = 500 * this.airFlips;
        this.coins += bonus;
        this.events.push({ type: "flip", back: this.spin > 0, bonus });
      }
      return;
    }
    if (this.airTime > 0.3) this.events.push({ type: "land", force: this.fallSpeed });
    if (this.airTime > 0) {
      this.bestAir = Math.max(this.bestAir, this.airTime);
      if (this.airTime >= 1 && !this.dead && !this.headHit) {
        const bonus = Math.round((this.airTime * 100) / 25) * 25;
        this.coins += bonus;
        this.events.push({ type: "air", seconds: this.airTime, bonus });
      }
      this.airTime = 0;
    }
    this.groundTime += dt;
    if (this.groundTime > 0.15) {
      this.spin = 0;
      this.airFlips = 0;
    }
  }

  private collect() {
    const p = this.chassis.getPosition();
    this.pickups = this.pickups.filter((item) => {
      if (item.x < p.x - 60) return false;
      if (Math.abs(item.x - p.x) > 4 || Math.abs(item.y - p.y) > 4) return true;
      const l = this.chassis.getLocalPoint(new Vec2(item.x, item.y));
      const reach = item.kind === "fuel" ? 0.5 : 0.38;
      const hull = this.vehicle.hulls[0];
      const hit =
        (l.x > hull[0][0] - reach && l.x < 1.7 + reach && l.y > -0.5 - reach && l.y < 0.8 + reach) ||
        this.wheels.some((w) => Vec2.distance(w.body.getPosition(), new Vec2(item.x, item.y)) < w.r + reach);
      if (!hit) return true;
      if (item.kind === "fuel") {
        this.fuel = 1;
        this.emptyTime = 0;
        this.events.push({ type: "fuel", x: item.x, y: item.y });
      } else {
        this.coins += item.value;
        this.events.push({ type: "coin", x: item.x, y: item.y, value: item.value });
      }
      return false;
    });
  }

  private checkEnd(dt: number) {
    if (this.headHit && !this.dead) {
      this.dead = true;
      this.neck.setLimits(-1.5, 1.5);
      if (Math.abs(this.spin) > Math.PI * 1.1) {
        const bonus = 300;
        this.coins += bonus;
        this.events.push({ type: "neckflip", bonus });
      }
      this.events.push({ type: "crash" });
    }
    if (this.dead) {
      this.endTimer += dt;
      if (this.endTimer > 1.5) this.over = "crash";
      return;
    }
    if (this.fuel <= 0) {
      if (this.emptyTime === 0) this.events.push({ type: "empty" });
      this.emptyTime += dt;
      this.endTimer = this.speed < 0.4 ? this.endTimer + dt : 0;
      if (this.endTimer > 1.2 || this.emptyTime > 6) this.over = "fuel";
    } else {
      this.endTimer = 0;
    }
  }
}
