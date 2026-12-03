import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Vec2 } from 'planck';
import { Sandbox, FIXED_STEP } from '../src/game/physics/sandbox';
import { FixedClock } from '../src/game/clock';
import { PHYSICS_PRESET } from '../src/game/physics/physicsConfig';

function settle(game: Sandbox, steps = 180): void { for (let i = 0; i < steps; i++) game.step(); }

function loadStack(game: Sandbox, count = 3): void {
  settle(game);
  const bed = game.truck.chassis.getWorldPoint(Vec2(-0.8, 0.41));
  let top = bed.y + 0.03;
  for (const cargo of game.cargo.slice(0, count)) {
    cargo.body.setTransform(Vec2(bed.x, top + cargo.height / 2), 0);
    cargo.body.setLinearVelocity(Vec2());
    cargo.body.setAngularVelocity(0);
    top += cargo.height + 0.025;
  }
  settle(game, 360);
}

test('fixed time step is independent of render cadence and caps background catch-up', () => {
  for (const hz of [30, 60, 120, 144]) {
    const clock = new FixedClock();
    let ticks = 0;
    for (let i = 0; i < hz * 10; i++) clock.advance(1 / hz, () => ticks++);
    assert.equal(ticks, 600, `${hz} Hz renderer`);
  }
  const clock = new FixedClock();
  let ticks = 0;
  clock.advance(30, () => ticks++);
  assert.equal(ticks, 6);
  clock.reset();
  assert.equal(clock.advance(0, () => ticks++), 0);
  assert.equal(FIXED_STEP, 1 / 60);
});

test('three real cargo bodies settle on the sprung truck without accumulated jitter', () => {
  const game = new Sandbox();
  loadStack(game);
  assert.equal(game.loadedCargo().length, 3);
  const heights: number[] = [];
  for (let i = 0; i < 360; i++) {
    game.step();
    heights.push(game.cargo[2]!.body.getPosition().y);
  }
  const jitter = Math.max(...heights) - Math.min(...heights);
  assert.ok(jitter < 0.012, `settled top-box displacement ${jitter} m`);
  for (const body of game.dynamicBodies()) {
    assert.ok(Math.abs(body.getLinearVelocity().y) < 0.03);
  }
});

test('live tuning changes both WheelJoints and cached contacts, and survives restart', () => {
  const game = new Sandbox();
  loadStack(game, 1);
  const bodyCount = game.world.getBodyCount();
  const body = game.cargo[0]!.body;
  game.applyTuning({ frequency: 2.3, damping: 0.35, friction: 0 });
  assert.equal(game.world.getBodyCount(), bodyCount, 'tuning must not rebuild the world');
  assert.equal(game.truck.joints[0]!.getSpringFrequencyHz(), 2.3);
  assert.equal(game.truck.joints[1]!.getSpringDampingRatio(), 0.35);
  let contacts = 0;
  for (let edge = body.getContactList(); edge; edge = edge.next) {
    if (!edge.contact.isTouching()) continue;
    contacts++;
    assert.equal(edge.contact.getFriction(), 0, 'an existing contact must update immediately');
  }
  assert.ok(contacts > 0);
  game.applyTuning({ friction: 1.2 });
  for (let edge = body.getContactList(); edge; edge = edge.next) {
    const contact = edge.contact;
    assert.ok(Math.abs(contact.getFriction() - Math.sqrt(contact.getFixtureA().getFriction() * contact.getFixtureB().getFriction())) < 1e-10);
  }
  game.reset();
  assert.equal(game.tuning.frequency, 2.3);
  assert.equal(game.cargo[0]!.body.getFixtureList()!.getFriction(), 1.2);
  assert.equal(game.truck.joints[1]!.getSpringFrequencyHz(), 2.3);
  game.applyTuning({ frequency: NaN, damping: Infinity, friction: -20 });
  assert.deepEqual(game.tuning, { frequency: 2.3, damping: 0.35, friction: 0 });
});

test('spring frequency changes actual loaded chassis sag', () => {
  function chassisHeight(frequency: number): number {
    const game = new Sandbox();
    game.applyTuning({ frequency });
    loadStack(game, 2);
    return game.truck.chassis.getPosition().y;
  }
  const soft = chassisHeight(2);
  const firm = chassisHeight(6);
  assert.ok(firm - soft > 0.04, `soft ${soft}, firm ${firm}`);
});

test('ghost drag, rotation and gentle release preserve body identity and count', () => {
  const game = new Sandbox();
  settle(game);
  const cargo = game.cargo.at(-1)!;
  const start = cargo.body.getPosition().clone();
  const bodyCount = game.world.getBodyCount();
  assert.equal(game.grab(start), true);
  const initialAngle = cargo.body.getAngle();
  game.rotateGrabbed();
  assert.ok(Math.abs(cargo.body.getAngle() - initialAngle - Math.PI / 2) < 1e-8);
  game.drag(Vec2(3.6, 4.5));
  settle(game, 120);
  assert.ok(Vec2.distance(cargo.body.getPosition(), Vec2(3.6, 4.5)) < 0.15);
  game.release();
  assert.equal(game.grabbed, null);
  settle(game, 180);
  assert.ok(cargo.body.getPosition().y < 3);
  assert.equal(game.world.getBodyCount(), bodyCount);
});

test('identical fixed-step input produces identical physics and drives over the first hill', () => {
  function simulate() {
    const game = new Sandbox();
    assert.equal(game.startDriving(), false);
    loadStack(game, 1);
    assert.equal(game.startDriving(), true);
    let maxHeight = 0;
    for (let i = 0; i < 600; i++) {
      game.step({ throttle: i < 480 ? 1 : 0, tilt: 0 });
      maxHeight = Math.max(maxHeight, game.truck.chassis.getPosition().y);
      for (const body of game.dynamicBodies()) {
        assert.ok(Number.isFinite(body.getPosition().x) && Number.isFinite(body.getAngle()));
      }
    }
    assert.ok(game.truck.chassis.getPosition().x > 28);
    assert.ok(maxHeight > 2.2, 'the truck must travel over an actual hill');
    return game.snapshot();
  }
  assert.deepEqual(simulate(), simulate());
});

test('suspension stops bound compression and droop without locking wheel rotation', () => {
  const game = new Sandbox();
  game.applyTuning({ frequency: 1, damping: 0.1 });
  game.world.setGravity(Vec2());
  game.truck.chassis.setTransform(Vec2(5, 8), 0);
  game.truck.wheels.forEach((wheel, i) => {
    wheel.setTransform(Vec2(i ? 6.8 : 3.15, 7.15), 0);
    wheel.setAngularVelocity(8);
    game.truck.joints[i]!.enableMotor(false);
  });
  let minimum = Infinity, maximum = -Infinity;
  for (let i = 0; i < 180; i++) {
    if (i % 30 === 0) for (const wheel of game.truck.wheels) {
      wheel.applyLinearImpulse(Vec2(0, i % 60 === 0 ? -20 : 20), wheel.getWorldCenter(), true);
    }
    game.step();
    for (const joint of game.truck.joints) {
      const travel = joint.getJointTranslation();
      minimum = Math.min(minimum, travel); maximum = Math.max(maximum, travel);
      assert.ok(travel >= PHYSICS_PRESET.truck.suspensionLowerTravel - 0.012, `droop ${travel}`);
      assert.ok(travel <= PHYSICS_PRESET.truck.suspensionUpperTravel + 0.012, `compression ${travel}`);
    }
  }
  assert.ok(minimum < -0.2 && maximum > 0.1, `both stops must actually be exercised: ${minimum} .. ${maximum}`);
  assert.ok(game.truck.wheels.every((wheel) => Math.abs(wheel.getAngularVelocity()) > 7.5));
});

test('lowered center of mass preserves total mass, central inertia and collision geometry', () => {
  const game = new Sandbox();
  const chassis = game.truck.chassis;
  let mass = 0, weightedX = 0, weightedY = 0, inertia = 0, fixtures = 0;
  for (let fixture = chassis.getFixtureList(); fixture; fixture = fixture.getNext()) {
    const data = { mass: 0, center: Vec2(), I: 0 };
    fixture.getMassData(data);
    mass += data.mass; weightedX += data.mass * data.center.x; weightedY += data.mass * data.center.y;
    inertia += data.I; fixtures++;
  }
  const original = Vec2(weightedX / mass, weightedY / mass), center = chassis.getLocalCenter();
  assert.equal(fixtures, 4, 'COM tuning must not add an invisible collision plate');
  assert.ok(Math.abs(chassis.getMass() - mass) < 1e-9);
  assert.ok(Math.abs(center.y - original.y + 0.2) < 1e-9);
  assert.ok(Math.abs((chassis.getInertia() - mass * center.lengthSquared()) - (inertia - mass * original.lengthSquared())) < 1e-9);
});

test('a three-box stack stays aboard during initial flat-road acceleration', () => {
  const game = new Sandbox();
  loadStack(game, 3);
  assert.equal(game.startDriving(), true);
  const start = game.truck.chassis.getPosition().x;
  for (let i = 0; i < 75; i++) game.step({ throttle: 1, tilt: 0 });
  assert.ok(game.truck.chassis.getPosition().x > start + 1);
  assert.equal(game.loadedCargo().length, 3);
});


test('ghost rejects overlap and bounds, rechecks on release, and returns safely to tray', () => {
  const game = new Sandbox(); settle(game);
  const cargo = game.cargo.at(-1)!, bodyCount = game.world.getBodyCount(), joints = game.world.getJointCount();
  assert.equal(game.grab(cargo.body.getPosition()), true);
  assert.equal(cargo.body.isActive(), false);
  assert.equal(game.world.getJointCount(), joints);
  const zone = game.dropZone();
  game.drag(Vec2((zone.minX + zone.maxX) / 2, zone.minY + cargo.height / 2 + .08));
  assert.equal(game.packer.dragging!.isValidDrop, true);
  // A body entering after the last move must invalidate the release.
  const other = game.cargo[1]!;
  other.body.setTransform(cargo.body.getPosition(), 0);
  game.release();
  assert.ok(cargo.body.getPosition().x < 0);
  assert.equal(cargo.body.isActive(), true);
  assert.equal(game.grabbed, null);
  assert.equal(game.world.getBodyCount(), bodyCount);
  assert.equal(game.grab(cargo.body.getPosition()), true);
  game.drag(Vec2(zone.minX, zone.minY + 3));
  assert.equal(game.packer.dragging!.isValidDrop, false);
  game.release();
  assert.ok(cargo.body.getPosition().x < 0);
});

test('ghost moves through a loaded parcel without applying impulses and gently places rotated cargo', () => {
  const game = new Sandbox(); loadStack(game, 1);
  const loaded = game.cargo[0]!, cargo = game.cargo.at(-1)!;
  const before = loaded.body.getPosition().clone();
  assert.equal(game.grab(cargo.body.getPosition()), true);
  game.drag(loaded.body.getPosition());
  assert.equal(game.packer.dragging!.isValidDrop, false);
  settle(game, 60);
  assert.ok(Vec2.distance(before, loaded.body.getPosition()) < .02);
  game.rotateGrabbed();
  const zone = game.dropZone();
  game.drag(Vec2((zone.minX + zone.maxX) / 2, zone.minY + 3));
  assert.equal(game.packer.dragging!.isValidDrop, true);
  game.release();
  assert.equal(cargo.body.isActive(), true);
  assert.equal(cargo.body.getLinearVelocity().y, -.4);
  assert.equal(cargo.body.getAngularVelocity(), 0);
  assert.equal(cargo.body.getAngle(), Math.PI / 2);
  settle(game, 240);
  assert.equal(game.loadedCargo().length, 2);
  assert.equal(game.grab(cargo.body.getPosition()), true);
  game.release(true);
  assert.ok(cargo.body.getPosition().x < 0);
  assert.equal(cargo.body.isActive(), true);
});

test('stock bed accepts three parcels side by side and keeps them through flat-road acceleration', () => {
  const game = new Sandbox(); settle(game);
  const zone = game.dropZone();
  let left = zone.minX + .045;
  for (const cargo of [...game.cargo].reverse().slice(0, 3)) {
    game.packer.pick(cargo);
    game.drag(Vec2(left + cargo.width / 2, zone.minY + cargo.height / 2 + .06));
    assert.equal(game.packer.dragging!.isValidDrop, true);
    game.release();
    left += cargo.width + .065;
    settle(game, 120);
  }
  assert.equal(game.loadedCargo().length, 3);
  const heights = game.loadedCargo().map((cargo) => cargo.body.getPosition().y);
  assert.ok(Math.max(...heights) - Math.min(...heights) < .06, 'three parcels must fit in one row');
  assert.equal(game.startDriving(), true);
  const start = game.truck.chassis.getPosition().x;
  for (let i = 0; i < 75; i++) game.step({ throttle: 1, tilt: 0 });
  assert.ok(game.truck.chassis.getPosition().x > start + 1);
  assert.equal(game.loadedCargo().length, 3);
});

test('packing assists small edge/floor/stack errors but refuses distant drops and deep overlaps', () => {
  const game = new Sandbox(); settle(game);
  const cargo = game.cargo.at(-1)!;
  game.packer.pick(cargo);
  const zone = game.dropZone(), half = game.packer.halfExtents;
  for (const x of [zone.minX + half.x - .2, zone.maxX - half.x + .2]) {
    game.drag(Vec2(x, zone.minY + half.y - .1));
    assert.equal(game.packer.dragging!.isValidDrop, true);
    const p = game.packer.dragging!.worldPos;
    assert.ok(p.x - half.x >= zone.minX && p.x + half.x <= zone.maxX);
    assert.ok(p.y - half.y >= zone.minY);
  }
  game.drag(Vec2(zone.minX + half.x - .5, zone.minY + 2));
  assert.equal(game.packer.dragging!.isValidDrop, false);
  game.release(true);
  loadStack(game, 1);
  const base = game.cargo[0]!;
  game.packer.pick(cargo);
  const p = base.body.getPosition();
  game.drag(Vec2(p.x, p.y + base.height / 2 + cargo.height / 2 - .12));
  assert.equal(game.packer.dragging!.isValidDrop, true);
  assert.ok(game.packer.dragging!.worldPos.y - cargo.height / 2 >= p.y + base.height / 2);
  game.release(); settle(game, 180);
  assert.equal(game.loadedCargo().length, 2);
  game.packer.pick(cargo);
  game.drag(base.body.getPosition());
  assert.equal(game.packer.dragging!.isValidDrop, false);
});
