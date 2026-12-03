import { Box, Vec2, World, type Body, type Vec2Value } from 'planck';
import { createCargo, type Cargo } from './cargo';
import { CargoPacker, type DropZoneBounds } from '../input/cargoPacker';
import { createTerrain, type TerrainRuntime } from './terrain';
import { createTruck, wheelGrounded, type Truck } from './truck';
import { PHYSICS_PRESET } from './physicsConfig';
import { STAGES, STAGE_BALANCE, type StageConfig } from '../levels/stages';
import { DEFAULT_UPGRADES, normalizeLevels, upgradeStats, type UpgradeLevels } from '../state/upgrades';
import { RewindBuffer, applyBodySnap, captureBody, type WorldSnapshot } from '../state/rewind';
import type { RewardCargo } from '../state/economy';

export const FIXED_STEP = PHYSICS_PRESET.world.fixedStep;
export const DEFAULT_TUNING = {
  frequency: PHYSICS_PRESET.truck.suspensionFrequencyHz,
  damping: PHYSICS_PRESET.truck.suspensionDampingRatio,
  friction: PHYSICS_PRESET.cargoTypes.box.friction,
};
export type Tuning = typeof DEFAULT_TUNING;
export type Mode = 'loading' | 'driving' | 'failed' | 'rewinding' | 'recovery';
export type FailureReason = 'overturned' | 'cargo_lost' | 'pit';
export interface Pose { x: number; y: number; angle: number }
export interface DriveInput { throttle: number; tilt: number }

export class Sandbox {
  world!: World;
  truck!: Truck;
  cargo!: Cargo[];
  terrain!: TerrainRuntime;
  inMud = false;
  arrived = false;
  deliveredCount = 0;
  deliveredItems: RewardCargo[] = [];
  maxProgress = 0;
  failureReason: FailureReason | null = null;
  readonly history = new RewindBuffer();
  rewindProgress = 0;
  private rewindElapsed = 0;
  private recoveryElapsed = 0;
  private overturnedTime = 0;
  private cargoLostTime = 0;
  private readonly departedCargo = new Set<number>();
  private restoredSteps = 0;
  levels: UpgradeLevels = { ...DEFAULT_UPGRADES };
  private uprightFinishTime = 0;
  private readonly glassImpulses = new Map<Cargo, number>();
  packer!: CargoPacker;
  private motorSpeed = 0;
  get grabbed(): Cargo | null { return this.packer?.dragging?.cargo ?? null; }
  readonly previous = new Map<Body, Pose>();
  tuning: Tuning = { ...DEFAULT_TUNING };
  mode: Mode = 'loading';
  ticks = 0;

  constructor(public stage: StageConfig = STAGES[0]!, levels: UpgradeLevels = DEFAULT_UPGRADES) {
    this.levels = normalizeLevels(levels);
    const suspension = upgradeStats(this.levels).suspension;
    this.tuning = { ...DEFAULT_TUNING, frequency: suspension.hz, damping: suspension.damping };
    this.reset();
  }

  installUpgrades(levels: UpgradeLevels): void {
    this.levels = normalizeLevels(levels);
    const suspension = upgradeStats(this.levels).suspension;
    this.tuning.frequency = suspension.hz; this.tuning.damping = suspension.damping;
    this.reset();
  }

  reset(stage: StageConfig = this.stage): void {
    this.release(true);
    this.stage = stage;
    this.world = new World({ gravity: Vec2(0, PHYSICS_PRESET.world.gravityY), allowSleep: true });
    this.terrain = createTerrain(this.world, stage);
    const dock = this.world.createBody();
    dock.createFixture(Box(2.3, 0.14, Vec2(-2.2, 0.73)), { friction: 0.8 });
    this.truck = createTruck(this.world, this.tuning, this.levels);
    const hasVip = stage.id === STAGE_BALANCE.finalBonus.stageId;
    this.cargo = createCargo(this.world, this.tuning.friction, hasVip ? [...stage.cargoPool, STAGE_BALANCE.finalBonus.cargo] : stage.cargoPool);
    if (hasVip) this.cargo.at(-1)!.golden = true;
    this.packer = new CargoPacker(this.world, this.cargo, () => this.dropZone());
    this.glassImpulses.clear();
    this.world.on('post-solve', (contact, impulse) => {
      const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
      for (const cargo of this.cargo) if (cargo.type === 'glass' && (cargo.body === a || cargo.body === b)) {
        this.glassImpulses.set(cargo, (this.glassImpulses.get(cargo) ?? 0) + impulse.normalImpulses.reduce((sum, value) => sum + value, 0));
      }
    });
    this.mode = 'loading';
    this.ticks = 0;
    this.motorSpeed = 0;
    this.inMud = this.arrived = false;
    this.deliveredCount = 0;
    this.deliveredItems = []; this.maxProgress = 0;
    this.failureReason = null;
    this.overturnedTime = this.cargoLostTime = this.rewindElapsed = this.recoveryElapsed = this.rewindProgress = this.restoredSteps = 0;
    this.departedCargo.clear(); this.history.reset();
    this.uprightFinishTime = 0;
    this.previous.clear();
    this.capturePoses();
  }

  dynamicBodies(): Body[] {
    return [this.truck.chassis, ...this.truck.wheels, ...this.cargo.map((cargo) => cargo.body), ...this.terrain.movingSurfaces.map((surface) => surface.body)];
  }

  private capturePoses(): void {
    for (const body of this.dynamicBodies()) {
      const position = body.getPosition();
      this.previous.set(body, { x: position.x, y: position.y, angle: body.getAngle() });
    }
  }

  step(input: DriveInput = { throttle: 0, tilt: 0 }): void {
    if (this.mode !== 'loading' && this.mode !== 'driving') return;
    this.capturePoses();
    this.inMud = this.terrain.applyForces(this.truck);
    const throttle = this.mode === 'driving' && !this.arrived ? Math.max(-1, Math.min(1, input.throttle)) : 0;
    const config = PHYSICS_PRESET.truck;
    const targetSpeed = throttle > 0 ? -this.truck.stats.engine.maxSpeed : throttle < 0 ? config.reverseMotorSpeed : 0;
    const maxSpeedChange = config.maxMotorAcceleration * FIXED_STEP;
    this.motorSpeed += Math.max(-maxSpeedChange, Math.min(maxSpeedChange, targetSpeed - this.motorSpeed));
    for (const joint of this.truck.joints) {
      joint.setMotorSpeed(this.motorSpeed);
      joint.setMaxMotorTorque(this.mode === 'loading' || this.arrived ? config.parkingTorque : throttle ? this.truck.stats.engine.torque : config.coastingTorque);
    }
    if (this.mode === 'driving' && input.tilt && !this.truck.wheels.some(wheelGrounded)) {
      const chassis = this.truck.chassis;
      if (Math.abs(chassis.getAngularVelocity()) < 3) chassis.applyTorque(input.tilt * 36, true);
    }
    this.glassImpulses.clear();
    this.world.step(FIXED_STEP, PHYSICS_PRESET.world.velocityIterations, PHYSICS_PRESET.world.positionIterations);
    if (this.restoredSteps > 0 && --this.restoredSteps === 0) this.world.setWarmStarting(true);
    for (const [cargo, impulse] of this.glassImpulses) if (impulse > PHYSICS_PRESET.cargoTypes.glass.breakImpulse) {
      if (this.grabbed === cargo) this.release(); cargo.broken = true; cargo.body.setActive(false);
    }
    const angle = this.truck.chassis.getAngle();
    if (this.mode === 'driving') this.maxProgress = Math.max(this.maxProgress, Math.min(1, Math.max(0, (this.truck.chassis.getPosition().x - 5) / (this.terrain.finishX - 5))));
    const atFinish = this.mode === 'driving' && this.truck.chassis.getPosition().x >= this.terrain.finishX && Math.cos(angle) > 0.6;
    this.uprightFinishTime = atFinish ? this.uprightFinishTime + FIXED_STEP : 0;
    if (!this.arrived && this.uprightFinishTime >= 1.2 && this.loadedCargo().length) {
      this.deliveredItems = this.loadedCargo().map((cargo) => cargo.golden ? 'vip' : cargo.type);
      this.deliveredCount = this.deliveredItems.length; this.arrived = true;
    }
    this.packer.refresh();
    this.ticks++;
    if (this.mode === 'driving' && !this.arrived) {
      this.history.update(FIXED_STEP, () => this.captureWorld());
      this.checkFailure();
    }
  }

  private checkFailure(): void {
    const chassis = this.truck.chassis, p = chassis.getPosition();
    this.overturnedTime = Math.cos(chassis.getAngle()) < -.5 ? this.overturnedTime + FIXED_STEP : 0;
    const recoverable = this.cargo.some((cargo) => {
      if (!this.departedCargo.has(cargo.id) || cargo.broken || !cargo.body.isActive()) return false;
      const local = chassis.getLocalPoint(cargo.body.getPosition());
      return local.x > this.truck.bedRear - 1.25 && local.x < this.truck.bedFront + 1.25 && local.y > -1.5 && local.y < 10;
    });
    this.cargoLostTime = this.departedCargo.size && !recoverable ? this.cargoLostTime + FIXED_STEP : 0;
    const reason: FailureReason | null = p.y < this.terrain.heightAt(p.x) - 2 ? 'pit'
      : this.overturnedTime >= 2 ? 'overturned' : this.cargoLostTime >= 1.5 ? 'cargo_lost' : null;
    if (reason) { this.failureReason = reason; this.mode = 'failed'; this.release(); }
  }

  captureWorld(): WorldSnapshot {
    return { timestamp: this.ticks * FIXED_STEP, stageId: this.stage.id, finishHold: this.uprightFinishTime,
      chassis: captureBody(this.truck.chassis), wheels: this.truck.wheels.map(captureBody),
      cargos: this.cargo.map((cargo) => ({ ...captureBody(cargo.body), id: String(cargo.id), intact: !cargo.broken })),
      dynamicProps: this.terrain.movingSurfaces.map((surface, i) => ({ ...captureBody(surface.body), id: String(i) })),
    };
  }

  restoreWorld(snap: WorldSnapshot): void {
    if (this.world.isLocked()) throw new Error('Cannot rewind a locked physics world');
    if (snap.stageId !== this.stage.id || snap.wheels.length !== this.truck.wheels.length || snap.cargos.length !== this.cargo.length
      || snap.dynamicProps.length !== this.terrain.movingSurfaces.length
      || snap.cargos.some((cargo, i) => cargo.id !== String(this.cargo[i]!.id)) || snap.dynamicProps.some((prop, i) => prop.id !== String(i))) throw new Error('Rewind snapshot does not match this world');
    this.release(); this.world.clearForces();
    applyBodySnap(this.truck.chassis, snap.chassis);
    snap.wheels.forEach((body, i) => applyBodySnap(this.truck.wheels[i]!, body));
    snap.cargos.forEach((body, i) => { const cargo = this.cargo[i]!; cargo.broken = !body.intact; applyBodySnap(cargo.body, body); });
    snap.dynamicProps.forEach((body, i) => applyBodySnap(this.terrain.movingSurfaces[i]!.body, body));
    this.motorSpeed = 0;
    for (const joint of this.truck.joints) { joint.setMotorSpeed(0); joint.setMaxMotorTorque(PHYSICS_PRESET.truck.parkingTorque); }
    this.world.setWarmStarting(false); this.restoredSteps = 6;
    this.ticks = Math.round(snap.timestamp / FIXED_STEP); this.uprightFinishTime = snap.finishHold;
    this.arrived = this.inMud = false; this.deliveredCount = 0;
    this.deliveredItems = [];
    this.glassImpulses.clear(); this.previous.clear(); this.capturePoses();
  }

  beginRewind(): boolean {
    if (this.mode !== 'failed' || !this.history.hasHistory()) return false;
    this.mode = 'rewinding'; this.rewindElapsed = this.rewindProgress = 0;
    return true;
  }
  advanceRewind(dt: number): void {
    if (this.mode !== 'rewinding' || !Number.isFinite(dt) || dt <= 0) return;
    this.rewindElapsed += dt; this.rewindProgress = Math.min(1, this.rewindElapsed / .8);
    const snap = this.history.frameFromNewest(Math.floor(this.rewindProgress * (this.history.size - 1)));
    if (!snap) return;
    this.restoreWorld(snap);
    if (this.rewindProgress >= 1) {
      this.history.reset(); this.failureReason = null; this.overturnedTime = this.cargoLostTime = 0;
      this.mode = 'recovery'; this.recoveryElapsed = 0;
    }
  }
  advanceRecovery(dt: number): void {
    if (this.mode !== 'recovery') return;
    this.recoveryElapsed += Math.max(0, dt);
    if (this.recoveryElapsed >= .5) this.resumeRecovery();
  }
  resumeRecovery(): void { if (this.mode === 'recovery') this.mode = 'driving'; }

  applyTuning(next: Partial<Tuning>): void {
    const finiteClamp = (value: number | undefined, current: number, min: number, max: number) =>
      value !== undefined && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : current;
    this.tuning = {
      frequency: finiteClamp(next.frequency, this.tuning.frequency, 1, 8),
      damping: finiteClamp(next.damping, this.tuning.damping, 0.1, 1),
      friction: finiteClamp(next.friction, this.tuning.friction, 0, 1.5),
    };
    for (const joint of this.truck.joints) {
      joint.setSpringFrequencyHz(this.tuning.frequency);
      joint.setSpringDampingRatio(this.tuning.damping);
    }
    for (const cargo of this.cargo) {
      if (cargo.type !== 'box') continue;
      for (let fixture = cargo.body.getFixtureList(); fixture; fixture = fixture.getNext()) {
        fixture.setFriction(this.tuning.friction);
      }
    }
    // Box2D caches combined friction on contacts; updating fixtures alone is not live tuning.
    for (let contact = this.world.getContactList(); contact; contact = contact.getNext()) {
      contact.resetFriction();
    }
    for (const body of this.dynamicBodies()) body.setAwake(true);
  }

  dropZone(): DropZoneBounds {
    const chassis = this.truck.chassis;
    const rear = chassis.getWorldPoint(Vec2(this.truck.bedRear + .10, .43));
    const front = chassis.getWorldPoint(Vec2(this.truck.bedFront - .04, .43));
    return { minX: rear.x, maxX: front.x, minY: Math.max(rear.y, front.y), maxY: Math.min(rear.y, front.y) + 5.5 };
  }

  grab(point: Vec2Value): boolean {
    if (this.mode !== 'loading' || this.grabbed) return false;
    for (const cargo of [...this.cargo].reverse()) {
      if (cargo.broken || !cargo.body.isActive() || !cargo.body.getFixtureList()?.testPoint(point)) continue;
      this.packer.pick(cargo);
      this.previous.delete(cargo.body);
      return true;
    }
    return false;
  }

  drag(point: Vec2Value): void {
    this.packer.move(point);
    if (this.grabbed) this.previous.delete(this.grabbed.body);
  }

  rotateGrabbed(): void {
    this.packer.rotateCurrent();
    if (this.grabbed) this.previous.delete(this.grabbed.body);
  }

  release(cancel = false): void {
    const cargo = this.grabbed;
    if (!cargo) return;
    if (cancel) this.packer.cancel();
    else this.packer.drop(this.ticks * FIXED_STEP);
    this.previous.delete(cargo.body);
  }

  loadedCargo(): Cargo[] {
    const candidates = this.cargo.filter(({ body, width, height, radius, broken }) => {
      if (broken) return false;
      if (body === this.grabbed?.body) return false;
      const position = this.truck.chassis.getLocalPoint(body.getPosition());
      const angle = body.getAngle() - this.truck.chassis.getAngle();
      const halfHeight = radius ?? (Math.abs(Math.sin(angle)) * width / 2 + Math.abs(Math.cos(angle)) * height / 2);
      return position.x > this.truck.bedRear - .06 && position.x < this.truck.bedFront
        && position.y - halfHeight > 0.3 && position.y < 7;
    });
    const supported = new Set<Body>([this.truck.chassis]);
    // Only cargo in a touching chain rooted in the bed counts; a box held above it
    // or lying beside the truck must not silently enable departure.
    for (let pass = 0; pass < candidates.length; pass++) {
      for (const cargo of candidates) {
        for (let edge = cargo.body.getContactList(); edge; edge = edge.next) {
          if (edge.other && edge.contact.isTouching() && supported.has(edge.other)) {
            supported.add(cargo.body);
            break;
          }
        }
      }
    }
    return candidates.filter((cargo) => supported.has(cargo.body));
  }

  startDriving(): boolean {
    if (this.mode !== 'loading') return false;
    if (this.loadedCargo().length === 0) return false;
    this.release();
    this.departedCargo.clear(); for (const cargo of this.loadedCargo()) this.departedCargo.add(cargo.id);
    this.mode = 'driving';
    this.history.reset(); this.history.record(this.captureWorld());
    return true;
  }

  pose(body: Body, alpha: number): Pose {
    const position = body.getPosition();
    const before = this.previous.get(body);
    if (!before) return { ...position, angle: body.getAngle() };
    return {
      x: before.x + (position.x - before.x) * alpha,
      y: before.y + (position.y - before.y) * alpha,
      angle: before.angle + (body.getAngle() - before.angle) * alpha,
    };
  }

  snapshot() {
    const serialize = (body: Body) => ({
      x: body.getPosition().x, y: body.getPosition().y, angle: body.getAngle(),
      vx: body.getLinearVelocity().x, vy: body.getLinearVelocity().y,
      angularVelocity: body.getAngularVelocity(), awake: body.isAwake(),
    });
    return {
      packing: this.packer.dragging ? { worldPos: { ...this.packer.dragging.worldPos }, rotationSteps: this.packer.dragging.rotationSteps, isValidDrop: this.packer.dragging.isValidDrop } : null,
      mode: this.mode, ticks: this.ticks, tuning: { ...this.tuning },
      stageId: this.stage.id, finishX: this.terrain.finishX, arrived: this.arrived, inMud: this.inMud,
      levels: { ...this.levels }, stats: this.truck.stats, deliveredCount: this.deliveredCount,
      deliveredItems: [...this.deliveredItems], maxProgress: this.maxProgress,
      failureReason: this.failureReason, rewind: { frames: this.history.size, bytes: this.history.byteLength, progress: this.rewindProgress,
        seconds: Math.max(0, this.ticks * FIXED_STEP - (this.history.oldest()?.timestamp ?? this.ticks * FIXED_STEP)) },
      movingSurfaces: this.terrain.movingSurfaces.map((surface) => ({ kind: surface.kind, ...serialize(surface.body) })),
      loaded: this.loadedCargo().length, grabbed: this.grabbed?.id ?? null,
      truck: serialize(this.truck.chassis),
      wheels: this.truck.wheels.map(serialize),
      joints: this.truck.joints.map((joint) => ({
        frequency: joint.getSpringFrequencyHz(), damping: joint.getSpringDampingRatio(),
        translation: joint.getJointTranslation(),
      })),
      cargo: this.cargo.map((cargo) => ({
        id: cargo.id, type: cargo.type, active: cargo.body.isActive(), broken: cargo.broken, golden: cargo.golden, width: cargo.width, height: cargo.height,
        friction: cargo.body.getFixtureList()!.getFriction(), ...serialize(cargo.body),
      })),
    };
  }
}
