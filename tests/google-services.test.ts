import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NativeGoogleApi, safeGameEvent } from '../src/sdk/google';

test('native rewards require literal earned callback and reject concurrent requests', async () => {
  let finish!: (value: { rewarded: boolean }) => void;
  const api = new NativeGoogleApi({ initialize: async () => ({}), showRewarded: () => new Promise(resolve => { finish = resolve; }) });
  const pending = api.rewardedBreak();
  assert.equal(await api.rewardedBreak(), false);
  finish({ rewarded: true }); assert.equal(await pending, true);
});
test('cancelled, failed and malformed native callbacks never earn rewards', async () => {
  for (const value of [{ rewarded: false }, {}, { rewarded: 'true' }]) {
    const api = new NativeGoogleApi({ initialize: async () => ({}), showRewarded: async () => value as { rewarded: boolean } });
    assert.equal(await api.rewardedBreak(), false);
  }
  const api = new NativeGoogleApi({ initialize: async () => ({}), showRewarded: async () => { throw new Error('offline'); } });
  assert.equal(await api.rewardedBreak(), false);
});
test('analytics accepts only authored game events and scalar non-personal metadata', () => {
  assert.deepEqual(safeGameEvent('level_end', { level: 2, success: 1, email: 'secret', coins: Infinity, reason: 'lost' }), { name: 'level_end', parameters: { level: 2, success: 1, reason: 'lost' } });
  assert.equal(safeGameEvent('arbitrary_event', { level: 2 }), null);
  assert.equal(safeGameEvent('level_start', { level: -1 }), null);
});
