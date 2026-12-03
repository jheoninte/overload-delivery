import { Box, Chain, DistanceJoint, RevoluteJoint, Vec2, type Body, type World } from 'planck';
import { stageDistance, type StageConfig, type TerrainSegment } from '../levels/stages';
import { wheelGrounded, type Truck } from './truck';

export const ROAD_START = -22;
export const TRUCK_START_X = 5;
export interface SegmentPlacement { config: TerrainSegment; start: number; end: number }
export interface Gap { start: number; end: number; type: 'wood_bridge' | 'seesaw' | 'jump_ramp' }
export interface MovingSurface { body: Body; width: number; height: number; kind: 'wood_bridge' | 'seesaw' }
export interface TerrainProfile {
  segments: SegmentPlacement[]; gaps: Gap[]; points: Vec2[]; finishX: number; endX: number;
  heightAt(x: number): number; isGap(x: number): boolean;
}

/** Cubic Hermite spline, with tangents in world metres per metre. */
export function hermite(t: number, a: number, b: number, tangentA = 0, tangentB = 0, length = 1): number {
  return (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * tangentA * length
    + (-2 * t ** 3 + 3 * t ** 2) * b + (t ** 3 - t ** 2) * tangentB * length;
}
function hump(t: number, height: number): number {
  return t < 0.5 ? hermite(t * 2, 0, height) : hermite(t * 2 - 1, height, 0);
}
function rampGap(segment: SegmentPlacement): Gap {
  const start = segment.start + segment.config.length * 0.4;
  return { start, end: start + Math.min(6, segment.config.length * 0.14), type: 'jump_ramp' };
}
function localHeight(segment: SegmentPlacement, x: number): number {
  const { type, length, amplitude = 1.5 } = segment.config;
  const t = Math.max(0, Math.min(1, (x - segment.start) / length));
  if (type === 'hill_gentle' || type === 'hill_steep') return hump(t, amplitude);
  if (type === 'speed_bumps') return hump((t * Math.max(1, Math.floor(length / 4))) % 1, amplitude);
  if (type === 'mud_pit') return -hump(t, 0.14);
  if (type === 'jump_ramp') {
    const gap = rampGap(segment), launchLength = gap.start - segment.start, landingLength = segment.end - gap.end;
    if (x <= gap.start) return hermite((x - segment.start) / launchLength, 0, amplitude, 0, 0.325, launchLength);
    if (x >= gap.end) return hermite((x - gap.end) / landingLength, amplitude * 0.45, 0, -Math.min(0.28, amplitude * 1.35 / landingLength), 0, landingLength);
    return amplitude + (amplitude * 0.45 - amplitude) * (x - gap.start) / (gap.end - gap.start);
  }
  return 0;
}

export function buildTerrainProfile(stage: StageConfig): TerrainProfile {
  let x = TRUCK_START_X;
  const segments = stage.segments.map((config) => {
    const segment = { config, start: x, end: x + config.length }; x = segment.end; return segment;
  });
  const finishX = TRUCK_START_X + stageDistance(stage), endX = finishX + 12;
  const gaps: Gap[] = segments.flatMap((segment) => {
    const type = segment.config.type;
    if (type === 'jump_ramp') return [rampGap(segment)];
    if (type === 'wood_bridge' || type === 'seesaw') {
      const span = type === 'seesaw' ? 10 : Math.min(16, segment.config.length - 8);
      const center = (segment.start + segment.end) / 2;
      return [{ start: center - span / 2, end: center + span / 2, type }];
    }
    return [];
  });
  const heightAt = (at: number): number => {
    const segment = segments.find((item) => at >= item.start && at <= item.end);
    return segment ? localHeight(segment, at) : 0;
  };
  const isGap = (at: number) => gaps.some((gap) => at > gap.start + 1e-6 && at < gap.end - 1e-6);
  // Include exact feature endpoints as well as regular quarter-metre samples.
  const samples = new Set<number>([ROAD_START, endX, ...segments.flatMap((segment) => [segment.start, segment.end]), ...gaps.flatMap((gap) => [gap.start, gap.end])]);
  for (let at = ROAD_START; at < endX; at += 0.25) samples.add(at);
  const points = [...samples].sort((a, b) => a - b).map((at) => Vec2(at, heightAt(at)));
  return { segments, gaps, points, finishX, endX, heightAt, isGap };
}

export function createTerrain(world: World, stage: StageConfig) {
  const profile = buildTerrainProfile(stage);
  const ground = world.createBody();
  const movingSurfaces: MovingSurface[] = [];
  // Each connected road run shares chain vertices; physical gaps end the run.
  let run: Vec2[] = [];
  const publish = () => { if (run.length > 1) ground.createFixture(Chain(run), { friction: 0.85 }); run = []; };
  for (let i = 0; i < profile.points.length - 1; i++) {
    const a = profile.points[i]!, b = profile.points[i + 1]!;
    if (profile.isGap((a.x + b.x) / 2)) { publish(); continue; }
    if (!run.length) run.push(a);
    run.push(b);
  }
  publish();
  ground.createFixture(Chain([Vec2(ROAD_START, 15), Vec2(ROAD_START, 0)]));
  ground.createFixture(Chain([Vec2(profile.endX, 0), Vec2(profile.endX, 15)]));
  for (const gap of profile.gaps) {
    ground.createFixture(Chain([Vec2(gap.start, profile.heightAt(gap.start)), Vec2(gap.start, -4), Vec2(gap.end, -4), Vec2(gap.end, profile.heightAt(gap.end))]), { friction: 0.85 });
    if (gap.type === 'jump_ramp') continue;
    if (gap.type === 'seesaw') {
      const center = (gap.start + gap.end) / 2;
      const body = world.createDynamicBody({ position: Vec2(center, -0.09), angularDamping: 1.4 });
      body.createFixture(Box((gap.end - gap.start) / 2, 0.09), { density: 3, friction: 1 });
      world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -0.09, upperAngle: 0.09,
        enableMotor: true, motorSpeed: 0, maxMotorTorque: 4,
      }, ground, body, body.getPosition()));
      movingSurfaces.push({ body, width: gap.end - gap.start, height: 0.18, kind: 'seesaw' });
    } else {
      const count = Math.ceil((gap.end - gap.start) / 0.8), width = (gap.end - gap.start) / count;
      let previous = ground;
      for (let i = 0; i < count; i++) {
        const center = gap.start + width * (i + 0.5);
        const body = world.createDynamicBody({ position: Vec2(center, -0.09), linearDamping: 0.25, angularDamping: 0.7 });
        body.createFixture(Box(width / 2, 0.09), { density: 6, friction: 1 });
        world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -0.12, upperAngle: 0.12 }, previous, body, Vec2(gap.start + width * i, -0.09)));
        world.createJoint(new DistanceJoint({ frequencyHz: 5, dampingRatio: 0.9, length: 2.5 }, ground, body, Vec2(center, 2.41), body.getPosition()));
        previous = body; movingSurfaces.push({ body, width, height: 0.18, kind: 'wood_bridge' });
      }
      world.createJoint(new RevoluteJoint({}, previous, ground, Vec2(gap.end, -0.09)));
    }
  }
  for (const segment of profile.segments) {
    if (segment.config.type === 'low_tunnel') {
      const start = segment.start + 5, end = segment.end - 5, underside = segment.config.clearanceY ?? 3.4;
      ground.createFixture(Box((end - start) / 2, 0.2, Vec2((start + end) / 2, underside + 0.2)), { friction: 0.5 });
    }
    if (segment.config.type === 'mud_pit') {
      ground.createFixture(Box(segment.config.length / 2, 0.45, Vec2((segment.start + segment.end) / 2, 0.1)), { isSensor: true });
    }
  }
  return {
    ...profile, movingSurfaces,
    applyForces(truck: Truck): boolean {
      const x = truck.chassis.getPosition().x;
      const muddy = profile.segments.some((segment) => segment.config.type === 'mud_pit' && x >= segment.start && x <= segment.end);
      if (muddy && truck.wheels.some(wheelGrounded)) {
        truck.chassis.applyForceToCenter(Vec2(-truck.chassis.getLinearVelocity().x * truck.chassis.getMass() * 2.6, 0), true);
        return true;
      }
      return false;
    },
  };
}
export type TerrainRuntime = ReturnType<typeof createTerrain>;
