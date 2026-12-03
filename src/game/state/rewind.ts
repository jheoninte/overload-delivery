import { Vec2, type Body } from 'planck';

export interface BodySnap { x: number; y: number; angle: number; vx: number; vy: number; av: number; active: boolean }
export interface WorldSnapshot {
  timestamp: number;
  stageId: number;
  finishHold: number;
  chassis: BodySnap;
  wheels: BodySnap[];
  cargos: Array<BodySnap & { id: string; intact: boolean }>;
  dynamicProps: Array<BodySnap & { id: string }>;
}
interface Slot { values: Float32Array; flags: Uint8Array; timestamp: number; finishHold: number }

/** Fixed 50-slot ring. Identifiers are stored once; body values never shift. */
export class RewindBuffer {
  readonly capacity = 50;
  readonly interval = .1;
  private slots: Slot[] = [];
  private head = 0;
  private count = 0;
  private accumulator = 0;
  private stageId = 0;
  private wheelCount = 0;
  private cargoIds: string[] = [];
  private propIds: string[] = [];
  reset(): void { this.head = this.count = this.accumulator = 0; }
  get size(): number { return this.count; }
  get byteLength(): number { return this.slots.reduce((sum, slot) => sum + slot.values.byteLength + slot.flags.byteLength + 16, 0); }
  hasHistory(): boolean { return this.count > 5; }
  update(dt: number, capture: () => WorldSnapshot): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.accumulator += dt;
    if (this.accumulator + 1e-9 < this.interval) return;
    // A large caller delta cannot recreate missing states by capturing duplicates.
    this.accumulator = Math.max(0, this.accumulator - this.interval) % this.interval;
    this.record(capture());
  }
  record(snap: WorldSnapshot): void {
    const bodies = [snap.chassis, ...snap.wheels, ...snap.cargos, ...snap.dynamicProps];
    const cargoIds = snap.cargos.map((body) => body.id), propIds = snap.dynamicProps.map((body) => body.id);
    if (this.stageId !== snap.stageId || this.wheelCount !== snap.wheels.length || cargoIds.join() !== this.cargoIds.join() || propIds.join() !== this.propIds.join() || !this.slots.length) {
      this.reset(); this.stageId = snap.stageId; this.wheelCount = snap.wheels.length;
      this.cargoIds = cargoIds; this.propIds = propIds;
      this.slots = Array.from({ length: this.capacity }, () => ({ values: new Float32Array(bodies.length * 6), flags: new Uint8Array(bodies.length), timestamp: 0, finishHold: 0 }));
    }
    const slot = this.slots[this.head]!;
    bodies.forEach((body, i) => {
      slot.values.set([body.x, body.y, body.angle, body.vx, body.vy, body.av], i * 6);
      slot.flags[i] = (body.active ? 1 : 0) | ('intact' in body && body.intact ? 2 : 0);
    });
    slot.timestamp = snap.timestamp; slot.finishHold = snap.finishHold;
    this.head = (this.head + 1) % this.capacity; this.count = Math.min(this.capacity, this.count + 1);
  }
  frameFromNewest(offset: number): WorldSnapshot | null {
    if (!this.count) return null;
    const age = Math.max(0, Math.min(this.count - 1, Math.floor(offset)));
    const slot = this.slots[(this.head - 1 - age + this.capacity) % this.capacity]!;
    const body = (i: number): BodySnap => {
      const v = slot.values, k = i * 6;
      return { x: v[k]!, y: v[k + 1]!, angle: v[k + 2]!, vx: v[k + 3]!, vy: v[k + 4]!, av: v[k + 5]!, active: !!(slot.flags[i]! & 1) };
    };
    const cargoStart = 1 + this.wheelCount, propStart = cargoStart + this.cargoIds.length;
    return { timestamp: slot.timestamp, stageId: this.stageId, finishHold: slot.finishHold, chassis: body(0),
      wheels: Array.from({ length: this.wheelCount }, (_, i) => body(i + 1)),
      cargos: this.cargoIds.map((id, i) => ({ ...body(cargoStart + i), id, intact: !!(slot.flags[cargoStart + i]! & 2) })),
      dynamicProps: this.propIds.map((id, i) => ({ ...body(propStart + i), id })),
    };
  }
  oldest(): WorldSnapshot | null { return this.frameFromNewest(this.count - 1); }
}

export function captureBody(body: Body): BodySnap {
  const p = body.getPosition(), v = body.getLinearVelocity();
  return { x: p.x, y: p.y, angle: body.getAngle(), vx: v.x, vy: v.y, av: body.getAngularVelocity(), active: body.isActive() };
}
/** Call outside world.step; all bodies (including terrain) must be restored together. */
export function applyBodySnap(body: Body, snap: BodySnap, zeroVelocity = true): void {
  body.setActive(snap.active); body.setTransform(Vec2(snap.x, snap.y), snap.angle);
  body.setLinearVelocity(zeroVelocity ? Vec2() : Vec2(snap.vx * .25, snap.vy * .25));
  body.setAngularVelocity(zeroVelocity ? 0 : snap.av * .25); body.setAwake(true);
}
