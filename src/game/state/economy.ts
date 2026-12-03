import type { CargoType } from '../levels/stages';

export type RewardCargo = CargoType | 'vip';
export const CARGO_VALUE_MULT: Readonly<Record<RewardCargo, number>> = { box: 1, barrel: 1.3, safe: 1.5, appliance: 1.6, glass: 2, vip: 3 };
export const STACK_MULTIPLIERS = [1, 1.2, 1.4, 1.7, 2, 2.3, 2.6, 3] as const;
export function getStackMultiplier(deliveredCount: number): number {
  if (!Number.isFinite(deliveredCount) || deliveredCount < 1) return 0;
  return STACK_MULTIPLIERS[Math.min(Math.floor(deliveredCount), STACK_MULTIPLIERS.length) - 1]!;
}
export function getCargoSubtotal(baseReward: number, deliveredItems: readonly RewardCargo[]): number {
  const base = Number.isFinite(baseReward) ? Math.max(0, baseReward) : 0;
  return deliveredItems.reduce((sum, type) => sum + base * CARGO_VALUE_MULT[type], 0);
}
export function calculateDeliveryPayout(baseReward: number, deliveredItems: readonly RewardCargo[], isReplay: boolean) {
  const rawSum = getCargoSubtotal(baseReward, deliveredItems);
  const stackMult = getStackMultiplier(deliveredItems.length);
  return { subtotal: Math.round(rawSum), stackMult, total: Math.round(rawSum * stackMult * (isReplay ? .6 : 1)) };
}
export function calculateFailConsolation(baseReward: number, progressRatio: number): number {
  const base = Number.isFinite(baseReward) ? Math.max(0, baseReward) : 0;
  const ratio = Number.isFinite(progressRatio) ? Math.min(1, Math.max(.1, progressRatio)) : .1;
  return Math.max(10, Math.round(base * .5 * ratio));
}
