import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Vec2, World } from 'planck';
import { STAGES, STAGE_BALANCE, stageAct, stageDistance } from '../src/game/levels/stages';
import { buildTerrainProfile, createTerrain } from '../src/game/physics/terrain';
import { Sandbox } from '../src/game/physics/sandbox';
import { calculateDeliveryPayout } from '../src/game/state/economy';

test('all 15 stage distances, cargo counts, acts and introduction order match the plan', () => {
  assert.equal(STAGES.length, 15);
  const distances = [140, 170, 200, 220, 240, 250, 260, 280, 300, 310, 330, 340, 370, 400, 450];
  const counts = [4, 5, 5, 6, 5, 5, 7, 5, 7, 7, 6, 7, 7, 8, 8];
  STAGES.forEach((stage, i) => {
    assert.equal(stage.id, i + 1); assert.equal(stageDistance(stage), distances[i]);
    assert.equal(stage.cargoPool.length, counts[i]); assert.equal(stageAct(stage), Math.ceil((i + 1) / 3));
    assert.ok(stage.segments.every((segment) => segment.length > 0));
    assert.ok(stage.segments[0]!.length >= 20 && stage.segments.at(-1)!.length >= 12);
  });
  for (const [type, first] of [['safe', 3], ['glass', 4], ['barrel', 6], ['appliance', 8]] as const) {
    assert.equal(STAGES.find((stage) => stage.cargoPool.includes(type))!.id, first);
  }
  assert.ok(calculateDeliveryPayout(STAGES[0]!.baseReward, STAGES[0]!.cargoPool, false).total >= STAGE_BALANCE.engineLevel2ReferenceCost);
  assert.equal(STAGE_BALANCE.finalBonus.stageId, 15);
});

test('Hermite terrain is deterministic, continuous at joins and reaches the planned 22/30 degree slopes', () => {
  for (const stage of STAGES) {
    const profile = buildTerrainProfile(stage);
    assert.deepEqual(profile.points, buildTerrainProfile(stage).points);
    assert.equal(profile.finishX - 5, stageDistance(stage));
    for (const segment of profile.segments) {
      for (const x of [segment.start, segment.end]) {
        assert.ok(Math.abs(profile.heightAt(x - 0.0001) - profile.heightAt(x + 0.0001)) < 0.00001);
      }
    }
    assert.ok(profile.points.every((point) => Number.isFinite(point.y)));
  }
  for (const [id, expected] of [[3, 22], [13, 30]]) {
    const profile = buildTerrainProfile(STAGES[id! - 1]!);
    const slope = Math.max(...profile.points.slice(1).map((point, i) => Math.abs((point.y - profile.points[i]!.y) / (point.x - profile.points[i]!.x))));
    assert.ok(Math.abs(Math.atan(slope) * 180 / Math.PI - expected!) < 0.6);
  }
});

test('all stages initialize and simulate without nonfinite bodies or spontaneous glass breakage', () => {
  for (const stage of STAGES) {
    const game = new Sandbox(stage);
    assert.equal(game.cargo.length, stage.cargoPool.length + (stage.id === 15 ? 1 : 0));
    assert.equal(game.cargo.filter((cargo) => cargo.golden).length, stage.id === 15 ? 1 : 0);
    for (let i = 0; i < 240; i++) game.step();
    for (const body of game.dynamicBodies()) assert.ok(Number.isFinite(body.getPosition().x) && Number.isFinite(body.getPosition().y) && Number.isFinite(body.getAngle()), `ST${stage.id}`);
    assert.ok(game.cargo.every((cargo) => !cargo.broken), `glass broke at dock ST${stage.id}`);
    const masses = game.cargo.map((cargo) => cargo.body.getMass());
    assert.ok(Math.max(...masses) / Math.min(...masses) <= 4, `actual cargo mass ratio ST${stage.id}`);
  }
});

test('bridges flex under load and seesaws rotate within actual hinge stops', () => {
  const world = new World(Vec2(0, -18));
  const terrain = createTerrain(world, STAGES[3]!);
  for (let i = 0; i < 180; i++) world.step(1 / 60, 10, 8);
  const plank = terrain.movingSurfaces[Math.floor(terrain.movingSurfaces.length / 4)]!.body;
  const startY = plank.getPosition().y;
  let minimum = startY;
  for (let i = 0; i < 60; i++) { plank.applyForceToCenter(Vec2(0, -70), true); world.step(1 / 60, 10, 8); minimum = Math.min(minimum, plank.getPosition().y); }
  assert.ok(startY - minimum > 0.01, `bridge flex ${startY - minimum}`);
  const seesawWorld = new World(Vec2(0, -18));
  const seesaw = createTerrain(seesawWorld, STAGES[8]!).movingSurfaces.find((surface) => surface.kind === 'seesaw')!.body;
  for (let i = 0; i < 120; i++) { seesaw.applyTorque(100, true); seesawWorld.step(1 / 60, 10, 8); }
  assert.ok(seesaw.getAngle() > 0.04 && seesaw.getAngle() < 0.13);
});

test('tunnel clearance is a real ceiling and jump gaps contain no invisible road', () => {
  const world = new World(Vec2(0, -18));
  const tunnel = createTerrain(world, STAGES[6]!);
  const roof = tunnel.segments.find((segment) => segment.config.type === 'low_tunnel')!;
  let underside = Infinity;
  world.rayCast(Vec2((roof.start + roof.end) / 2, 2.8), Vec2((roof.start + roof.end) / 2, 10), (fixture, point, _normal, fraction) => {
    if (fixture.isSensor()) return -1;
    underside = point.y; return fraction;
  });
  assert.ok(Math.abs(underside - roof.config.clearanceY!) < 1e-6);
  const jumpWorld = new World(Vec2(0, -18));
  const jump = createTerrain(jumpWorld, STAGES[9]!).gaps.find((gap) => gap.type === 'jump_ramp')!;
  let floor = -Infinity;
  jumpWorld.rayCast(Vec2((jump.start + jump.end) / 2, 15), Vec2((jump.start + jump.end) / 2, -10), (_fixture, point, _normal, fraction) => { floor = point.y; return fraction; });
  assert.ok(Math.abs(floor + 4) < 1e-6, `gap floor ${floor}`);
});

test('mud slows the actual truck without changing its drive input', () => {
  function speed(x: number) {
    const game = new Sandbox(STAGES[4]!);
    for (let i = 0; i < 180; i++) game.step();
    const shiftX = x - game.truck.chassis.getPosition().x, shiftY = game.terrain.heightAt(x);
    for (const body of [game.truck.chassis, ...game.truck.wheels]) {
      body.setTransform(Vec2(body.getPosition().x + shiftX, body.getPosition().y + shiftY), body.getAngle());
      body.setLinearVelocity(Vec2(5, 0));
    }
    game.truck.joints.forEach((joint) => joint.enableMotor(false)); game.mode = 'driving';
    for (let i = 0; i < 45; i++) game.step();
    return { vx: game.truck.chassis.getLinearVelocity().x, muddy: game.inMud };
  }
  const clean = speed(8), muddy = speed(41);
  assert.equal(clean.muddy, false); assert.equal(muddy.muddy, true);
  assert.ok(muddy.vx < clean.vx * 0.85, `${muddy.vx} vs ${clean.vx}`);
});

test('glass breaks after a hard physical impact and barrels roll on a real slope', () => {
  const glassGame = new Sandbox(STAGES[3]!);
  const glass = glassGame.cargo.find((cargo) => cargo.type === 'glass')!;
  glass.body.setTransform(Vec2(10, 10), 0);
  for (let i = 0; i < 180; i++) glassGame.step();
  assert.equal(glass.broken, true); assert.equal(glass.body.isActive(), false);
  assert.equal(glassGame.grab(glass.body.getPosition()), false);
  const barrelGame = new Sandbox(STAGES[5]!);
  const barrel = barrelGame.cargo.find((cargo) => cargo.type === 'barrel')!;
  const x = 37;
  barrel.body.setTransform(Vec2(x, barrelGame.terrain.heightAt(x) + 0.55), 0);
  for (let i = 0; i < 120; i++) barrelGame.step();
  assert.ok(Math.abs(barrel.body.getPosition().x - x) > 0.2);
  assert.ok(Math.abs(barrel.body.getAngularVelocity()) > 0.1);
});

test('a stock truck can deliver one box through each of the first three stages', () => {
  for (const stage of STAGES.slice(0, 3)) {
    const game = new Sandbox(stage);
    for (let i = 0; i < 180; i++) game.step();
    const box = game.cargo[0]!;
    const bed = game.truck.chassis.getWorldPoint(Vec2(-0.8, 0.41));
    box.body.setTransform(Vec2(bed.x, bed.y + 0.52), 0); box.body.setLinearVelocity(Vec2());
    for (let i = 0; i < 180; i++) game.step();
    assert.equal(game.startDriving(), true);
    for (let i = 0; i < 6000 && !game.arrived; i++) game.step({ throttle: game.truck.chassis.getLinearVelocity().x < 5.5 ? 1 : 0, tilt: 0 });
    assert.equal(game.arrived, true, `ST${stage.id}: x=${game.truck.chassis.getPosition().x}, cargo=${game.loadedCargo().length}`);
  }
});
