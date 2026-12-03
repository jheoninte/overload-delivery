import { AABB, Vec2, type World, type Vec2Value } from 'planck';
import type { Cargo } from '../physics/cargo';

export interface DropZoneBounds { minX: number; maxX: number; minY: number; maxY: number }
export interface DraggingCargo {
  cargo: Cargo;
  worldPos: { x: number; y: number };
  rotationSteps: number;
  isValidDrop: boolean;
}

/** Physics-only packing state. Pointer ownership and WebGL presentation stay outside. */
export class CargoPacker {
  dragging: DraggingCargo | null = null;
  private readonly homes = new Map<Cargo, { x: number; y: number }>();
  readonly placedAt = new Map<number, number>();
  private pointerPos = { x: 0, y: 0 };

  constructor(private readonly world: World, cargos: Cargo[], private readonly getZone: () => DropZoneBounds) {
    for (const cargo of cargos) this.homes.set(cargo, { ...cargo.body.getPosition() });
  }

  pick(cargo: Cargo): void {
    this.cancel();
    const body = cargo.body;
    const rotationSteps = ((Math.round(body.getAngle() / (Math.PI / 2)) % 4) + 4) % 4;
    // Retain identity, material, VIP and rewind metadata while removing all contacts.
    body.setActive(false);
    body.setLinearVelocity(Vec2()); body.setAngularVelocity(0);
    this.dragging = { cargo, worldPos: { ...body.getPosition() }, rotationSteps, isValidDrop: false };
    this.move(body.getPosition());
  }

  move(point: Vec2Value): void {
    if (!this.dragging || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    this.pointerPos = { x: point.x, y: point.y };
    this.refresh();
  }

  rotateCurrent(): void {
    if (!this.dragging) return;
    this.dragging.rotationSteps = (this.dragging.rotationSteps + 1) % 4;
    this.refresh();
  }

  get halfExtents(): { x: number; y: number } {
    const item = this.dragging!;
    const { width, height, radius } = item.cargo;
    return radius ? { x: radius, y: radius } : item.rotationSteps % 2
      ? { x: height / 2, y: width / 2 } : { x: width / 2, y: height / 2 };
  }

  private overlaps(x: number, y: number, halfX: number, halfY: number): boolean {
    // Query proxies are fat AABBs. Confirm against current shapes, never stale proxies.
    const bounds = AABB(Vec2(x - halfX + .005, y - halfY + .005), Vec2(x + halfX - .005, y + halfY - .005));
    let overlap = false;
    this.world.queryAABB(bounds, (fixture) => {
      if (fixture.isSensor()) return true;
      const shape = fixture.getShape();
      for (let child = 0; child < shape.getChildCount(); child++) {
        const actual = new AABB();
        shape.computeAABB(actual, fixture.getBody().getTransform(), child);
        if (actual.lowerBound.x < bounds.upperBound.x && actual.upperBound.x > bounds.lowerBound.x
          && actual.lowerBound.y < bounds.upperBound.y && actual.upperBound.y > bounds.lowerBound.y) {
          overlap = true; return false;
        }
      }
      return true;
    });
    return overlap;
  }

  refresh(): void {
    const item = this.dragging;
    if (!item) return;
    const zone = this.getZone(), half = this.halfExtents, p = this.pointerPos;
    const minX = zone.minX + half.x, maxX = zone.maxX - half.x;
    const x = Math.max(minX, Math.min(maxX, p.x));
    const y = Math.max(zone.minY + half.y + .015, p.y);
    item.isValidDrop = false;
    item.worldPos = { ...p };
    // Only correct small loading errors; never fit oversized cargo, move through
    // another parcel or teleport a distant pointer into the truck.
    if (minX <= maxX && Math.abs(x - p.x) <= .28 && y - p.y <= .24) {
      for (let lift = 0; lift <= 6; lift++) {
        const candidateY = y + lift * .04;
        if (candidateY - p.y > .24 || candidateY + half.y > zone.maxY) break;
        if (this.overlaps(x, candidateY, half.x, half.y)) continue;
        item.worldPos = { x, y: candidateY };
        item.isValidDrop = true;
        break;
      }
    }
    item.cargo.body.setTransform(item.worldPos, item.rotationSteps * Math.PI / 2);
  }

  drop(time: number): boolean {
    this.refresh();
    const item = this.dragging;
    if (!item) return false;
    if (!item.isValidDrop) { this.cancel(); return false; }
    item.cargo.body.setLinearVelocity(Vec2(0, -.4));
    item.cargo.body.setAngularVelocity(0);
    item.cargo.body.setActive(true); item.cargo.body.setAwake(true);
    this.placedAt.set(item.cargo.id, time);
    this.dragging = null;
    return true;
  }

  cancel(): void {
    const item = this.dragging;
    if (!item) return;
    const home = this.homes.get(item.cargo)!;
    // Returning to an occupied tray slot must never insert a collider into a stack.
    let y = home.y;
    while (this.overlaps(home.x, y, item.cargo.width / 2, item.cargo.height / 2)) y += .12;
    const body = item.cargo.body;
    body.setTransform(Vec2(home.x, y), 0);
    body.setLinearVelocity(Vec2()); body.setAngularVelocity(0);
    body.setActive(true); body.setAwake(true);
    this.placedAt.delete(item.cargo.id);
    this.dragging = null;
  }
}
