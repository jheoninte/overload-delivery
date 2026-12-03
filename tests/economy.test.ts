import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { calculateDeliveryPayout, calculateFailConsolation, CARGO_VALUE_MULT, type RewardCargo } from '../src/game/state/economy';
import { ProgressStore, SAVE_KEY } from '../src/game/state/progress';
import { STAGES } from '../src/game/levels/stages';
import { UPGRADE_COSTS } from '../src/game/state/upgrades';

const memory = () => { const map = new Map<string, string>(); return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } }; };
test('authored cargo values and stage bases produce exact full-load rewards including VIP', () => {
  assert.deepEqual(CARGO_VALUE_MULT, { box: 1, barrel: 1.3, safe: 1.5, appliance: 1.6, glass: 2, vip: 3 });
  const full = STAGES.map((stage) => calculateDeliveryPayout(stage.baseReward, [...stage.cargoPool, ...(stage.id === 15 ? ['vip' as const] : [])], false).total);
  assert.deepEqual(full, [204,350,495,1012,900,1064,2594,1624,3869,4446,4140,7488,6937,11934,18270]);
  assert.equal(full.reduce((a, b) => a + b, 0), 65327);
  assert.equal(calculateDeliveryPayout(55, ['box', 'glass'], true).total, 119);
  assert.deepEqual(calculateDeliveryPayout(420, [], false), { subtotal: 0, stackMult: 0, total: 0 });
  assert.equal(UPGRADE_COSTS.slice(0, 8).reduce<number>((a, b) => a + b, 0) * 4, 31760);
  const store = new ProgressStore(memory()), run = store.begin(7);
  const receipt = store.settle(run, 7, 105, STAGES[6]!.cargoPool)!;
  assert.equal(receipt.subtotal, 997.5, 'receipt must show exact cargo sum before final rounding');
  assert.equal(receipt.coins, 2594);
});
test('replay factor is captured at departure, while first delivery/bonus each settle exactly once', () => {
  const storage = memory(), p = new ProgressStore(storage), boxes: RewardCargo[] = ['box','box','box','box'];
  const id = p.begin(1), receipt = p.settle(id, 1, 30, boxes)!;
  assert.equal(receipt.coins, 204); assert.equal(receipt.replay, false);
  assert.equal(p.claimDouble(id, 'rewarded')!.doubled, true); assert.equal(p.data.coins, 408);
  assert.equal(p.claimDouble(id, 'rewarded'), null);
  const restored = new ProgressStore(storage); assert.equal(restored.claimDouble(id, 'rewarded'), null);
  const next = restored.begin(1); assert.equal(restored.data.active!.replay, true);
  assert.equal(restored.settle(next, 1, 30, boxes)!.coins, 122);
  assert.equal(restored.data.coins, 530);
  assert.equal(restored.claimDouble(id, 'rewarded'), null, 'stale ad response must not target a different receipt');
  restored.claimDouble(next, 'practice'); assert.equal(restored.data.coins, 652);
  assert.equal(new ProgressStore(storage).data.lastReceipt!.doubleSource, 'practice');
});
test('latest unclaimed receipt survives a new attempt and reload, and purchases cannot change its amount', () => {
  const storage = memory(), p = new ProgressStore(storage), id = p.begin(12);
  const receipt = p.settle(id, 12, 240, ['glass','glass','glass','glass','glass','box','box'])!;
  assert.equal(receipt.coins, 7488); p.purchase('engine'); p.begin(13);
  const reloaded = new ProgressStore(storage); assert.equal(reloaded.data.lastReceipt!.coins, 7488);
  assert.equal(reloaded.claimDouble(id, 'rewarded')!.coins, 7488); assert.equal(reloaded.data.coins, 14876);
  assert.equal(reloaded.claimDouble(id, 'rewarded'), null);
});
test('failure consolation is clamped, terminal once, applies replay factor and never marks a clear', () => {
  assert.equal(calculateFailConsolation(420, 2), 210); assert.equal(calculateFailConsolation(420, .7), 147);
  assert.equal(calculateFailConsolation(30, 0), 10); assert.equal(calculateFailConsolation(30, NaN), 10);
  const p = new ProgressStore(memory()), id = p.begin(15);
  assert.equal(p.settleFailure(id, 15, 420, .7), 147);
  assert.equal(p.settleFailure(id, 15, 420, 1), null); assert.equal(p.settle(id, 15, 420, ['vip']), null);
  assert.deepEqual(p.data.cleared, []); assert.equal(p.data.lastReceipt, null);
  const cleared = p.begin(15); p.settle(cleared, 15, 420, ['box']);
  const retry = p.begin(15); assert.equal(p.settleFailure(retry, 15, 420, 1), 126);
});
test('old v1 saves retain earned coins/parts and malformed receipt data cannot grant a bonus', () => {
  const storage = memory();
  storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, coins: 2345, levels: { engine: 4, suspension: 3, bed: 2, tires: 5 }, cleared: [1,2], serial: 3, active: { id: 3, stage: 2, paid: true } }));
  const p = new ProgressStore(storage); assert.equal(p.data.coins, 2345); assert.equal(p.data.levels.engine, 4);
  assert.equal(p.data.active!.replay, true); assert.equal(p.claimDouble(3, 'rewarded'), null);
  p.begin(3); const migrated = new ProgressStore(storage); assert.equal(migrated.data.coins, 2345); assert.equal(migrated.data.levels.tires, 5);
  storage.setItem(SAVE_KEY, JSON.stringify({ ...migrated.data, lastReceipt: { id: 4, stage: 3, baseReward: 45, items: ['unknown'], coins: 999999 } }));
  const bad = new ProgressStore(storage); assert.equal(bad.data.coins, 2345); assert.equal(bad.data.lastReceipt, null);
});
