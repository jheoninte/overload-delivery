export type UpgradeKey = 'engine' | 'suspension' | 'bed' | 'tires';
export type UpgradeLevels = Record<UpgradeKey, number>;
export const UPGRADE_KEYS: readonly UpgradeKey[] = ['engine', 'suspension', 'bed', 'tires'];
export const DEFAULT_UPGRADES: UpgradeLevels = { engine: 1, suspension: 1, bed: 1, tires: 1 };
export const UPGRADE_COSTS = [0, 100, 220, 420, 750, 1250, 2000, 3200, 5000, 7800] as const;
export const UPGRADE_STATS = {
  engine: [
    { torque: 38, maxSpeed: 18 }, { torque: 43, maxSpeed: 19 }, { torque: 48, maxSpeed: 20 },
    { torque: 53, maxSpeed: 21 }, { torque: 58, maxSpeed: 22 }, { torque: 63, maxSpeed: 23 },
    { torque: 68, maxSpeed: 24 }, { torque: 74, maxSpeed: 25 }, { torque: 80, maxSpeed: 26 }, { torque: 86, maxSpeed: 27 },
  ],
  suspension: [
    { hz: 4, damping: .60 }, { hz: 4.2, damping: .63 }, { hz: 4.4, damping: .66 },
    { hz: 4.6, damping: .69 }, { hz: 4.8, damping: .72 }, { hz: 5, damping: .75 },
    { hz: 5.2, damping: .78 }, { hz: 5.4, damping: .80 }, { hz: 5.6, damping: .83 }, { hz: 5.8, damping: .85 },
  ],
  bed: [
    { length: 3.5, wallHeight: .45 }, { length: 3.62, wallHeight: .5 }, { length: 3.74, wallHeight: .55 },
    { length: 3.86, wallHeight: .6 }, { length: 3.98, wallHeight: .65 }, { length: 4.1, wallHeight: .7 },
    { length: 4.22, wallHeight: .75 }, { length: 4.34, wallHeight: .8 }, { length: 4.46, wallHeight: .85 }, { length: 4.6, wallHeight: .9 },
  ],
  tires: [
    { friction: 1.3, radius: .5 }, { friction: 1.38, radius: .51 }, { friction: 1.46, radius: .52 },
    { friction: 1.54, radius: .54 }, { friction: 1.62, radius: .55 }, { friction: 1.7, radius: .56 },
    { friction: 1.78, radius: .58 }, { friction: 1.86, radius: .59 }, { friction: 1.93, radius: .61 }, { friction: 2, radius: .62 },
  ],
} as const;

export function normalizeLevels(value: unknown): UpgradeLevels {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return Object.fromEntries(UPGRADE_KEYS.map((key) => [key,
    typeof source[key] === 'number' && Number.isInteger(source[key]) ? Math.max(1, Math.min(10, source[key])) : 1,
  ])) as UpgradeLevels;
}
export function upgradeStats(levels: UpgradeLevels) {
  const safe = normalizeLevels(levels);
  return { engine: UPGRADE_STATS.engine[safe.engine - 1]!, suspension: UPGRADE_STATS.suspension[safe.suspension - 1]!,
    bed: UPGRADE_STATS.bed[safe.bed - 1]!, tires: UPGRADE_STATS.tires[safe.tires - 1]! };
}
export function nextCost(level: number): number | null { return level >= 1 && level < 10 ? UPGRADE_COSTS[level]! : null; }
