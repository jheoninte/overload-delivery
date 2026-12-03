import { DEFAULT_UPGRADES, nextCost, normalizeLevels, type UpgradeKey, type UpgradeLevels } from './upgrades';
import { calculateDeliveryPayout, calculateFailConsolation, getCargoSubtotal, CARGO_VALUE_MULT, type RewardCargo } from './economy';

export const SAVE_KEY = 'overload-delivery.progress.v1';
export interface DeliveryReceipt {
  id: number; stage: number; baseReward: number; items: RewardCargo[]; delivered: number;
  subtotal: number; multiplier: number; coins: number; replay: boolean; doubled: boolean;
  doubleSource?: 'rewarded' | 'practice';
}
export interface Progress {
  version: 1; coins: number; levels: UpgradeLevels; cleared: number[]; serial: number;
  active: { id: number; stage: number; paid: boolean; replay: boolean } | null;
  lastReceipt: DeliveryReceipt | null;
}
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
const fresh = (): Progress => ({ version: 1, coins: 0, levels: { ...DEFAULT_UPGRADES }, cleared: [], serial: 0, active: null, lastReceipt: null });
const integer = (value: unknown, max = 1_000_000_000): number => typeof value === 'number' && Number.isSafeInteger(value) ? Math.max(0, Math.min(max, value)) : 0;
function parseReceipt(value: unknown, serial: number): DeliveryReceipt | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as DeliveryReceipt;
  if (integer(r.id) !== r.id || r.id < 1 || r.id > serial || integer(r.stage, 15) !== r.stage || r.stage < 1
    || !Number.isFinite(r.baseReward) || r.baseReward < 0 || r.baseReward > 1_000_000_000
    || !Array.isArray(r.items) || !r.items.length || r.items.length > 9 || !r.items.every((item) => typeof item === 'string' && Object.hasOwn(CARGO_VALUE_MULT, item))) return null;
  const payout = calculateDeliveryPayout(r.baseReward, r.items, r.replay === true);
  if (payout.total !== r.coins || (r.doubled === true && r.doubleSource !== 'rewarded' && r.doubleSource !== 'practice')) return null;
  return { id: r.id, stage: r.stage, baseReward: r.baseReward, items: [...r.items], delivered: r.items.length,
    subtotal: getCargoSubtotal(r.baseReward, r.items), multiplier: payout.stackMult, coins: payout.total, replay: r.replay === true, doubled: r.doubled === true,
    ...(r.doubled === true ? { doubleSource: r.doubleSource } : {}) };
}
export function parseProgress(raw: string | null): Progress {
  try {
    const v: unknown = JSON.parse(raw ?? 'null');
    if (!v || typeof v !== 'object' || !('version' in v) || v.version !== 1) return fresh();
    const data = v as Progress, serial = integer(data.serial);
    const cleared = Array.isArray(data.cleared) ? [...new Set(data.cleared.filter((id) => Number.isInteger(id) && id >= 1 && id <= 15))] : [];
    const active = data.active && integer(data.active.id) > 0 && data.active.id <= serial && integer(data.active.stage, 15) === data.active.stage
      && data.active.stage >= 1 ? { id: data.active.id, stage: data.active.stage, paid: data.active.paid === true,
        replay: typeof data.active.replay === 'boolean' ? data.active.replay : cleared.includes(data.active.stage) } : null;
    return { version: 1, coins: integer(data.coins), levels: normalizeLevels(data.levels), serial, active,
      cleared, lastReceipt: parseReceipt(data.lastReceipt, serial) };
  } catch { return fresh(); }
}

export class ProgressStore {
  data: Progress = fresh();
  persistent = true;
  constructor(private storage?: StoragePort) {
    try { this.data = parseProgress(storage?.getItem(SAVE_KEY) ?? null); this.persistent = !!storage; }
    catch { this.persistent = false; }
  }
  private refresh(): void {
    if (!this.persistent) return;
    try { this.data = parseProgress(this.storage!.getItem(SAVE_KEY)); } catch { this.persistent = false; }
  }
  private save(): void {
    try { if (this.persistent) this.storage!.setItem(SAVE_KEY, JSON.stringify(this.data)); }
    catch { this.persistent = false; }
  }
  begin(stage: number): number {
    this.refresh();
    this.data.serial++;
    this.data.active = { id: this.data.serial, stage, paid: false, replay: this.data.cleared.includes(stage) }; this.save();
    return this.data.serial;
  }
  settle(run: number, stage: number, base: number, items: readonly RewardCargo[]): DeliveryReceipt | null {
    this.refresh();
    const active = this.data.active;
    if (!active || active.id !== run || active.stage !== stage || active.paid) return null;
    if (!items.length || items.length > 9 || !items.every((type) => Object.hasOwn(CARGO_VALUE_MULT, type)) || !Number.isFinite(base) || base < 0) return null;
    const payout = calculateDeliveryPayout(base, items, active.replay);
    const reward: DeliveryReceipt = { id: run, stage, baseReward: base, items: [...items], delivered: items.length,
      subtotal: getCargoSubtotal(base, items), multiplier: payout.stackMult, coins: payout.total, replay: active.replay, doubled: false };
    active.paid = true;
    this.data.coins = Math.min(1_000_000_000, this.data.coins + reward.coins);
    this.data.lastReceipt = reward;
    this.data.cleared = [...new Set([...this.data.cleared, stage])]; this.save();
    return reward;
  }
  settleFailure(run: number, stage: number, base: number, progressRatio: number): number | null {
    this.refresh(); const active = this.data.active;
    if (!active || active.id !== run || active.stage !== stage || active.paid) return null;
    const coins = calculateFailConsolation(base * (active.replay ? .6 : 1), progressRatio);
    active.paid = true; this.data.coins = Math.min(1_000_000_000, this.data.coins + coins); this.save(); return coins;
  }
  claimDouble(receiptId: number, source: 'rewarded' | 'practice'): DeliveryReceipt | null {
    this.refresh(); const receipt = this.data.lastReceipt;
    if (!receipt || receipt.id !== receiptId || receipt.doubled) return null;
    receipt.doubled = true; receipt.doubleSource = source;
    this.data.coins = Math.min(1_000_000_000, this.data.coins + receipt.coins); this.save(); return receipt;
  }
  purchase(key: UpgradeKey): 'bought' | 'max' | 'insufficient' {
    this.refresh();
    const cost = nextCost(this.data.levels[key]);
    if (cost === null) return 'max';
    if (this.data.coins < cost) return 'insufficient';
    this.data.coins -= cost; this.data.levels[key]++; this.save(); return 'bought';
  }
}
