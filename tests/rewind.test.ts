import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Vec2 } from 'planck';
import { Sandbox } from '../src/game/physics/sandbox';
import { STAGES } from '../src/game/levels/stages';
import { RewindBuffer } from '../src/game/state/rewind';
import { PokiBridge, type PokiApi } from '../src/sdk/poki';

function load(game: Sandbox): void {
  for (let i = 0; i < 180; i++) game.step();
  const cargo = game.cargo[0]!;
  cargo.body.setTransform(game.truck.chassis.getWorldPoint(Vec2(-.5, .43 + cargo.height / 2)), 0);
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.startDriving(), true);
}
test('ring wraps in chronological order, records every six physics ticks and reuses fixed storage', () => {
  const game = new Sandbox(), ring = new RewindBuffer(), snap = game.captureWorld();
  for (let i = 1; i <= 600; i++) ring.update(1 / 60, () => ({ ...snap, timestamp: i / 60 }));
  assert.equal(ring.size, 50); assert.ok(ring.hasHistory());
  assert.ok(Math.abs(ring.oldest()!.timestamp - 5.1) < 1e-9);
  assert.equal(ring.frameFromNewest(0)!.timestamp, 10);
  const bytes = ring.byteLength;
  for (let i = 0; i < 1000; i++) ring.record(snap);
  assert.equal(ring.byteLength, bytes); assert.equal(ring.size, 50);
  ring.reset(); assert.equal(ring.size, 0); assert.equal(ring.oldest(), null);
  ring.update(1, () => snap); assert.equal(ring.size, 1, 'large deltas must not synthesize duplicate past states');
});
test('all stages capture every moving plank/seesaw and allocate a bounded measured payload', () => {
  const sizes: number[] = [];
  for (const stage of STAGES) {
    const game = new Sandbox(stage); game.history.record(game.captureWorld());
    assert.equal(game.history.oldest()!.dynamicProps.length, game.terrain.movingSurfaces.length);
    const bodyCount = game.dynamicBodies().length;
    assert.equal(game.history.byteLength, 50 * (25 * bodyCount + 16)); sizes.push(game.history.byteLength);
  }
  assert.ok(sizes[0]! < 30_000);
  assert.ok(Math.max(...sizes) < 250_000);
  console.log(`Rewind typed payload: ST01 ${sizes[0]} bytes, maximum ${Math.max(...sizes)} bytes`);
});
test('restore recovers broken glass, all terrain and joints with zero velocities and finite resumed physics', () => {
  const game = new Sandbox(STAGES[3]!); load(game);
  const plank = game.terrain.movingSurfaces[10]!.body;
  plank.applyLinearImpulse(Vec2(0, -12), plank.getWorldCenter(), true);
  for (let i = 0; i < 60; i++) game.step();
  const snap = game.captureWorld(), bodyCount = game.world.getBodyCount(), jointCount = game.world.getJointCount();
  const glass = game.cargo.find((cargo) => cargo.type === 'glass')!;
  glass.broken = true; glass.body.setActive(false);
  for (const body of game.dynamicBodies()) { body.setTransform(Vec2(body.getPosition().x + 3, body.getPosition().y + 4), .7); body.setLinearVelocity(Vec2(4, -6)); }
  game.restoreWorld(snap);
  assert.equal(glass.broken, false); assert.equal(glass.body.isActive(), true);
  assert.equal(game.world.getBodyCount(), bodyCount); assert.equal(game.world.getJointCount(), jointCount);
  const restored = game.captureWorld();
  assert.equal(restored.dynamicProps.length, snap.dynamicProps.length);
  restored.dynamicProps.forEach((body, i) => assert.ok(Math.abs(body.x - snap.dynamicProps[i]!.x) < 1e-8));
  for (const body of game.dynamicBodies()) { assert.equal(body.getLinearVelocity().length(), 0); assert.equal(body.getAngularVelocity(), 0); }
  for (let i = 0; i < 120; i++) game.step();
  for (const body of game.dynamicBodies()) assert.ok(Number.isFinite(body.getPosition().x) && Number.isFinite(body.getAngle()) && body.getLinearVelocity().length() < 50);
});
test('failure freezes physics, rewind traverses history in .8 seconds, recovery holds for .5 seconds', () => {
  const game = new Sandbox(); load(game);
  for (let i = 0; i < 320; i++) game.step();
  const target = game.history.oldest()!;
  for (const body of [game.truck.chassis, ...game.truck.wheels, game.loadedCargo()[0]!.body]) {
    body.setTransform(Vec2(body.getPosition().x + 15, body.getPosition().y - 6), body.getAngle());
  }
  game.step();
  assert.equal(game.mode, 'failed'); assert.equal(game.failureReason, 'pit');
  const ticks = game.ticks; for (let i = 0; i < 20; i++) game.step({ throttle: 1, tilt: 1 });
  assert.equal(game.ticks, ticks); assert.equal(game.beginRewind(), true);
  game.advanceRewind(.4); assert.equal(game.mode, 'rewinding');
  game.advanceRewind(.4); assert.equal(game.mode, 'recovery'); assert.equal(game.history.size, 0);
  assert.ok(Math.abs(game.truck.chassis.getPosition().x - target.chassis.x) < .01);
  assert.equal(game.truck.joints[0]!.getMotorSpeed(), 0);
  game.advanceRecovery(.49); assert.equal(game.mode, 'recovery');
  game.advanceRecovery(.01); assert.equal(game.mode, 'driving');
  for (let i = 0; i < 90; i++) game.step();
  assert.ok(game.history.size > 5);
});
test('cargo loss only considers departed cargo, allows airtime, and reset discards old history', () => {
  const game = new Sandbox(); load(game);
  for (let i = 0; i < 120; i++) game.step();
  const carried = game.loadedCargo()[0]!;
  carried.body.setTransform(Vec2(0, 0), 0);
  for (let i = 0; i < 100; i++) game.step();
  assert.equal(game.mode, 'failed'); assert.equal(game.failureReason, 'cargo_lost');
  game.reset(STAGES[8]!); assert.equal(game.history.size, 0); assert.equal(game.failureReason, null); assert.equal(game.mode, 'loading');
});
test('overturn requires two continuous seconds and a first pedal input can end recovery', () => {
  const game = new Sandbox();
  game.mode = 'driving'; game.world.setGravity(Vec2());
  game.truck.chassis.setTransform(Vec2(15, 10), Math.PI);
  for (const joint of game.truck.joints) joint.enableMotor(false);
  game.truck.wheels.forEach((wheel, i) => wheel.setTransform(Vec2(15 + (i ? -1.8 : 1.85), 10.85), Math.PI));
  for (let i = 0; i < 119; i++) game.step(); assert.equal(game.mode, 'driving');
  for (let i = 0; i < 3; i++) game.step(); assert.equal(game.failureReason, 'overturned');
  assert.equal(game.beginRewind(), true); game.advanceRewind(.8); assert.equal(game.mode, 'recovery');
  game.resumeRecovery(); assert.equal(game.mode, 'driving');
});
test('Poki success/denial/errors stop gameplay, mute through ads, and never treat missing SDK as an ad', async () => {
  const calls: string[] = [], mute: boolean[] = [];
  let resolveAd!: (value: boolean) => void;
  const api: PokiApi = { init: async () => {}, gameLoadingFinished: () => calls.push('loaded'), gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'),
    rewardedBreak: () => new Promise((resolve) => { resolveAd = resolve; }) };
  const bridge = new PokiBridge(() => api, false, (v) => mute.push(v)); await bridge.initialize();
  bridge.setGameplay(true); bridge.setGameplay(true);
  const ad = bridge.requestRewindReward(); assert.equal(bridge.adPending, true);
  assert.equal(await bridge.requestRewindReward(), 'unavailable');
  bridge.setGameplay(false); resolveAd(true); assert.equal(await ad, 'rewarded');
  assert.deepEqual(calls, ['loaded', 'start', 'stop']); assert.deepEqual(mute, [true, false]);
  api.rewardedBreak = async () => false; assert.equal(await bridge.requestRewindReward(), 'denied');
  api.rewardedBreak = async () => { throw new Error('ad blocked'); }; assert.equal(await bridge.requestRewindReward(), 'denied');
  assert.equal(bridge.adPending, false); assert.equal(mute.at(-1), false);
  const missing = new PokiBridge(() => undefined, false, () => {}); await missing.initialize(); assert.equal(await missing.requestRewindReward(), 'unavailable');
  const local = new PokiBridge(() => undefined, true, () => {}); await local.initialize(); assert.equal(await local.requestRewindReward(), 'practice');
});
