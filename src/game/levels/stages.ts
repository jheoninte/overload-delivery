export type CargoType = 'box' | 'safe' | 'glass' | 'barrel' | 'appliance';
export type TerrainSegmentType = 'flat' | 'hill_gentle' | 'hill_steep' | 'speed_bumps' | 'wood_bridge' | 'mud_pit' | 'low_tunnel' | 'seesaw' | 'jump_ramp';
export interface TerrainSegment { type: TerrainSegmentType; length: number; amplitude?: number; clearanceY?: number }
export interface StageConfig {
  id: number;
  nameKey: string;
  theme: 'meadow' | 'farm' | 'canyon' | 'construction' | 'sunset';
  baseReward: number;
  cargoPool: CargoType[];
  segments: TerrainSegment[];
  recommendedAdHint?: 'safety_rope' | 'golden_vip' | 'rewind';
}

const cargo = (...groups: [CargoType, number][]): CargoType[] => groups.flatMap(([type, count]) => Array<CargoType>(count).fill(type));
const s = (type: TerrainSegmentType, length: number, amplitude?: number, clearanceY?: number): TerrainSegment => ({ type, length, amplitude, clearanceY });
function route(distance: number, ...features: TerrainSegment[]): TerrainSegment[] {
  const remaining = distance - 20 - features.reduce((sum, feature) => sum + feature.length, 0) - (features.length - 1) * 8;
  if (remaining < 12) throw new Error(`Stage route needs a 12m finish apron: ${distance}`);
  return [s('flat', 20), ...features.flatMap((feature, i) => i ? [s('flat', 8), feature] : [feature]), s('flat', remaining)];
}
// Per-item base; cargo value, stack count and replay factors live in economy.ts.
const REWARDS = [30, 35, 45, 55, 75, 95, 105, 145, 155, 190, 250, 240, 290, 340, 420] as const;
const level = (id: number, theme: StageConfig['theme'], cargoPool: CargoType[], segments: TerrainSegment[], recommendedAdHint?: StageConfig['recommendedAdHint']): StageConfig =>
  ({ id, nameKey: `stage.${String(id).padStart(2, '0')}`, theme, baseReward: REWARDS[id - 1]!, cargoPool, segments, recommendedAdHint });

export const STAGES: readonly StageConfig[] = [
  level(1, 'meadow', cargo(['box', 4]), route(140, s('hill_gentle', 40, 1.3), s('hill_gentle', 40, 1.3))),
  level(2, 'meadow', cargo(['box', 5]), route(170, s('speed_bumps', 28, 0.24), s('speed_bumps', 28, 0.3), s('hill_gentle', 34, 0.9))),
  level(3, 'meadow', cargo(['box', 4], ['safe', 1]), route(200, s('hill_steep', 64, 8.6), s('hill_gentle', 64, 3))),
  level(4, 'farm', cargo(['box', 4], ['glass', 2]), route(220, s('wood_bridge', 32), s('hill_gentle', 46, 1.4), s('wood_bridge', 32), s('hill_gentle', 32, 1.2))),
  level(5, 'farm', cargo(['box', 3], ['safe', 2]), route(240, s('mud_pit', 32), s('speed_bumps', 24, 0.18), s('mud_pit', 40), s('hill_gentle', 52, 2))),
  level(6, 'farm', cargo(['box', 3], ['barrel', 2]), route(250, s('hill_gentle', 48, 2.2), s('hill_gentle', 52, 2.6), s('hill_gentle', 44, 2.2), s('hill_gentle', 44, 1.8))),
  level(7, 'canyon', cargo(['box', 4], ['glass', 2], ['safe', 1]), route(260, s('low_tunnel', 36, undefined, 3.3), s('hill_gentle', 64, 2), s('low_tunnel', 36, undefined, 3.5), s('hill_gentle', 64, 2)), 'safety_rope'),
  level(8, 'canyon', cargo(['appliance', 1], ['box', 4]), route(280, s('hill_steep', 66, 8.89), s('wood_bridge', 28), s('hill_gentle', 66, 3.8), s('hill_steep', 52, 5.6))),
  level(9, 'canyon', cargo(['box', 3], ['barrel', 2], ['glass', 2]), route(300, s('hill_gentle', 50, 2), s('seesaw', 28), s('hill_gentle', 62, 3), s('seesaw', 28), s('hill_gentle', 62, 3.5)), 'rewind'),
  level(10, 'construction', cargo(['safe', 2], ['box', 4], ['glass', 1]), route(310, s('jump_ramp', 32, 1.8), s('hill_gentle', 54, 2.5), s('jump_ramp', 38, 2.3), s('hill_steep', 68, 7.3), s('hill_gentle', 48, 2))),
  level(11, 'construction', cargo(['appliance', 1], ['barrel', 2], ['box', 3]), route(330, s('mud_pit', 40), s('hill_steep', 64, 8.6), s('speed_bumps', 36, 0.32), s('mud_pit', 36), s('hill_gentle', 74, 3.8))),
  level(12, 'construction', cargo(['glass', 5], ['box', 2]), route(340, s('wood_bridge', 40), s('low_tunnel', 36, undefined, 3.35), s('wood_bridge', 40), s('hill_gentle', 74, 2.9), s('wood_bridge', 44), s('low_tunnel', 32, undefined, 3.35)), 'safety_rope'),
  level(13, 'sunset', cargo(['appliance', 2], ['safe', 2], ['box', 3]), route(370, s('hill_steep', 60, 11.55), s('jump_ramp', 36, 2.2), s('seesaw', 28), s('hill_steep', 60, 11.55), s('jump_ramp', 40, 2.6), s('hill_gentle', 72, 3.2)), 'rewind'),
  level(14, 'sunset', cargo(['box', 2], ['safe', 1], ['glass', 2], ['barrel', 2], ['appliance', 1]), route(400, s('low_tunnel', 36, undefined, 3.3), s('mud_pit', 36), s('wood_bridge', 36), s('jump_ramp', 36, 2.4), s('hill_steep', 64, 9), s('speed_bumps', 32, 0.35), s('hill_gentle', 80, 3.5)), 'rewind'),
  level(15, 'sunset', cargo(['box', 2], ['safe', 2], ['glass', 1], ['barrel', 1], ['appliance', 2]), route(450, s('hill_steep', 60, 11.55), s('wood_bridge', 36), s('mud_pit', 36), s('low_tunnel', 36, undefined, 3.4), s('seesaw', 28), s('speed_bumps', 32, 0.35), s('jump_ramp', 44, 3.2), s('hill_gentle', 32, 2), s('jump_ramp', 44, 3.2)), 'golden_vip'),
];

export const STAGE_NAMES = ['평화로운 마을길', '과속방지턱 골목', '첫 번째 오르막', '삐걱이는 나무다리', '진흙탕 농장', '굴러가는 통나무길', '낮은 터널 주의', '이사 가는 날', '시소 협곡', '공사장 점프대', '진흙과 방지턱', '유리 공예 축제', '롤러코스터 언덕', '지옥의 복합 코스', '전설의 풀적재 배달'] as const;
export const STAGE_NAME_KO: Readonly<Record<string, string>> = Object.fromEntries(STAGES.map((stage, i) => [stage.nameKey, STAGE_NAMES[i]!]));
export const stageDistance = (stage: StageConfig): number => stage.segments.reduce((sum, segment) => sum + segment.length, 0);
export const stageAct = (stage: StageConfig): number => Math.ceil(stage.id / 3);

// Ad/endless plans remain metadata. The VIP descriptor
// also supplies the ninth authored parcel in ST15.
export const STAGE_BALANCE = {
  engineLevel2ReferenceCost: 100,
  firstDeliveryFullLoadReward: Math.round(STAGES[0]!.baseReward * 4 * 1.7),
  lateFailureProgress: 0.7,
  rewindHintStages: [9, 13, 14, 15],
  ropeHintStages: [7, 12],
  finalBonus: { stageId: 15, cargo: 'box' as CargoType, valueMultiplier: 3, golden: true },
  unlockEndlessAfterStage: 15,
};
