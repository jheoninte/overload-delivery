import { Box, Circle, Vec2, type Body, type World } from 'planck';
import { PHYSICS_PRESET } from './physicsConfig';
import type { CargoType } from '../levels/stages';

export interface Cargo { id: number; type: CargoType; body: Body; width: number; height: number; radius?: number; broken: boolean; golden: boolean }

export function createCargo(world: World, friction: number, pool: readonly CargoType[]): Cargo[] {
  const tops = [0.91, 0.91, 0.91];
  return pool.map((type, id) => {
    const width = [1.05, 0.95, 1.05][id % 3]!;
    const dimensions = type === 'appliance' ? [0.8, 1.55] : type === 'safe' ? [0.85, 0.9] : type === 'barrel' ? [1, 1] : [width, 1];
    const w = dimensions[0]!, height = dimensions[1]!, column = id % 3;
    const body = world.createDynamicBody({
      position: Vec2(-3.5 + column * 1.3, tops[column]! + height / 2),
      ...PHYSICS_PRESET.cargoDefaults, bullet: true,
    });
    tops[column] = tops[column]! + height + 0.04;
    const material = PHYSICS_PRESET.cargoTypes[type];
    body.createFixture(type === 'barrel' ? Circle(0.5) : Box(w / 2, height / 2), {
      ...material, friction: type === 'box' ? friction : material.friction,
    });
    return { id, type, body, width: w, height, radius: type === 'barrel' ? 0.5 : undefined, broken: false, golden: false };
  });
}
