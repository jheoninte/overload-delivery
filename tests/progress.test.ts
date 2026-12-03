import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { type CircleShape, type PolygonShape, Vec2 } from 'planck';
import { ProgressStore, SAVE_KEY, parseProgress } from '../src/game/state/progress';
import { DEFAULT_UPGRADES, UPGRADE_COSTS, UPGRADE_KEYS, upgradeStats } from '../src/game/state/upgrades';
import { Sandbox } from '../src/game/physics/sandbox';
import { STAGES } from '../src/game/levels/stages';
import { calculateDeliveryPayout, getStackMultiplier } from '../src/game/state/economy';
const boxes = (n: number) => Array<'box'>(n).fill('box');

function memoryStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}
test('delivery payouts sum cargo values, apply stack/replay once and cap the load multiplier', () => {
  assert.equal(UPGRADE_COSTS.reduce<number>((sum, value) => sum + value, 0), 20740);
  assert.deepEqual([0,1,2,3,4,5,6,7,8,9].map(getStackMultiplier), [0,1,1.2,1.4,1.7,2,2.3,2.6,3,3]);
  assert.equal(calculateDeliveryPayout(30, boxes(4), false).total, 204);
  assert.equal(calculateDeliveryPayout(30, boxes(4), true).total, 122);
  assert.equal(getStackMultiplier(NaN), 0);
});
test('a delivery credits once across reloads, purchases debit exact costs and cap at ten', () => {
  const storage = memoryStorage(), store = new ProgressStore(storage);
  const run = store.begin(1);
  assert.equal(store.settle(run, 1, 30, boxes(4))!.coins, 204);
  assert.equal(store.settle(run, 1, 30, boxes(4)), null);
  const restored = new ProgressStore(storage);
  assert.equal(restored.settle(run, 1, 30, boxes(4)), null);
  assert.equal(restored.purchase('engine'), 'bought');
  assert.equal(restored.data.coins, 104);
  assert.equal(restored.data.levels.engine, 2);
  assert.equal(restored.purchase('engine'), 'insufficient');
  assert.deepEqual(new ProgressStore(storage).data, restored.data);
  const stale = restored.begin(2), current = restored.begin(3);
  assert.equal(restored.settle(stale, 2, 100, boxes(4)), null);
  assert.equal(restored.settle(current, 2, 100, boxes(4)), null);
  restored.settle(current, 3, 100000, boxes(8));
  for (const key of UPGRADE_KEYS) {
    while (restored.data.levels[key] < 10) assert.equal(restored.purchase(key), 'bought');
    assert.equal(restored.purchase(key), 'max');
  }
  assert.equal(new ProgressStore(storage).data.levels.bed, 10);
});
test('corrupt saves and denied storage recover without dropping in-session progress', () => {
  for (const raw of ['{', 'null', '12', '{"version":99}', '{"version":1,"coins":-100,"levels":{"engine":900}}']) {
    const data = parseProgress(raw); assert.ok(data.coins >= 0); assert.ok(data.levels.engine >= 1 && data.levels.engine <= 10);
  }
  const storage = memoryStorage(); storage.setItem(SAVE_KEY, '{bad');
  assert.equal(new ProgressStore(storage).data.coins, 0);
  const denied = new ProgressStore({ getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } });
  assert.equal(denied.persistent, false);
  const run = denied.begin(1); denied.settle(run, 1, 30, boxes(4));
  assert.equal(denied.purchase('engine'), 'bought'); assert.equal(denied.data.coins, 104);
  const quota = new ProgressStore({ getItem: () => null, setItem() { throw new Error('quota'); } });
  const id = quota.begin(1); quota.settle(id, 1, 30, boxes(4));
  assert.equal(quota.data.coins, 204); assert.equal(quota.persistent, false);
});
test('every upgrade level creates the authored wheel/bed shapes and drives real motor settings', () => {
  for (let level = 1; level <= 10; level++) {
    const levels = { engine: level, suspension: level, bed: level, tires: level };
    const game = new Sandbox(STAGES[0]!, levels), stats = upgradeStats(levels);
    const wheel = game.truck.wheels[0]!.getFixtureList()!;
    assert.equal((wheel.getShape() as CircleShape).getRadius(), stats.tires.radius);
    assert.equal(wheel.getFriction(), stats.tires.friction);
    const vertices = (game.truck.bed.getShape() as PolygonShape).m_vertices;
    assert.ok(Math.abs(Math.max(...vertices.map((p) => p.x)) - Math.min(...vertices.map((p) => p.x)) - stats.bed.length) < 1e-9);
    assert.equal(game.truck.joints[0]!.getSpringFrequencyHz(), stats.suspension.hz);
    assert.equal(game.truck.joints[0]!.getSpringDampingRatio(), stats.suspension.damping);
    game.mode = 'driving';
    for (let i = 0; i < 300; i++) game.step({ throttle: 1, tilt: 0 });
    assert.equal(game.truck.joints[0]!.getMaxMotorTorque(), stats.engine.torque);
    assert.ok(Math.abs(game.truck.joints[0]!.getMotorSpeed() + stats.engine.maxSpeed) < 1e-9);
    for (const body of game.dynamicBodies()) assert.ok(Number.isFinite(body.getPosition().y));
  }
});
test('installing parts resets the run and debug defaults to purchased suspension', () => {
  const game = new Sandbox(); game.applyTuning({ frequency: 2, damping: .2 });
  game.installUpgrades({ ...DEFAULT_UPGRADES, suspension: 7, bed: 10 });
  assert.equal(game.tuning.frequency, 5.2); assert.equal(game.tuning.damping, .78);
  assert.equal(game.mode, 'loading'); assert.equal(game.arrived, false);
  game.reset(STAGES[4]!); assert.equal(game.truck.stats.bed.length, 4.6);
});
test('arrival snapshots delivered cargo once and blocks driving-time cargo manipulation', () => {
  const game = new Sandbox();
  for (let i = 0; i < 180; i++) game.step();
  const cargo = game.cargo[0]!;
  cargo.body.setTransform(game.truck.chassis.getWorldPoint(Vec2(-.4, .43 + cargo.height / 2)), 0);
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.startDriving(), true);
  assert.equal(game.grab(cargo.body.getPosition()), false);
  const offset = game.terrain.finishX + 2 - game.truck.chassis.getPosition().x;
  for (const body of [game.truck.chassis, ...game.truck.wheels, cargo.body]) {
    body.setTransform(Vec2(body.getPosition().x + offset, body.getPosition().y), body.getAngle());
  }
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.arrived, true); assert.equal(game.deliveredCount, 1);
  cargo.body.setTransform(Vec2(0, 0), 0);
  game.step(); assert.equal(game.deliveredCount, 1);
});
