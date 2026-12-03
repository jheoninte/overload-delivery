import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { installLifecycle, type AppLifecycle } from '../src/platform/lifecycle';

class TestDocument extends EventTarget { hidden = false; }

test('native inactivity, hidden page and page cache all gate foreground independently', async () => {
  const doc = new TestDocument(), host = new EventTarget(), active: boolean[] = [];
  let notify = (_state: { isActive: boolean }) => {};
  let removed = false;
  const app: AppLifecycle = {
    addListener: async (_name, listener) => { notify = listener; return { remove: async () => { removed = true; } }; },
    getState: async () => ({ isActive: true }),
  };
  const dispose = await installLifecycle((value) => active.push(value), app, doc, host);
  notify({ isActive: false });
  doc.dispatchEvent(new Event('visibilitychange')); // visible document cannot override native inactive
  assert.deepEqual(active, [false, true, false]);
  doc.hidden = true;
  notify({ isActive: true });
  assert.equal(active.at(-1), false);
  doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
  host.dispatchEvent(new Event('pagehide'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(active.at(-1), false);
  host.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(active, [false, true, false, true, false, true]);
  dispose();
  host.dispatchEvent(new Event('pagehide'));
  assert.equal(active.at(-1), true);
  assert.equal(removed, true);
});

test('a delayed native state read cannot undo an interruption', async () => {
  const active: boolean[] = [], doc = new TestDocument(), host = new EventTarget();
  let notify = (_state: { isActive: boolean }) => {};
  let finish!: (state: { isActive: boolean }) => void;
  const pending = installLifecycle((value) => active.push(value), {
    addListener: async (_name, listener) => { notify = listener; return { remove: async () => {} }; },
    getState: () => new Promise((resolve) => { finish = resolve; }),
  }, doc, host);
  await Promise.resolve();
  notify({ isActive: false }); finish({ isActive: true });
  const dispose = await pending;
  assert.deepEqual(active, [false]);
  notify({ isActive: true }); assert.deepEqual(active, [false, true]); dispose();
});

test('web page restores foreground after page cache return without a native plugin', async () => {
  const active: boolean[] = [], doc = new TestDocument(), host = new EventTarget();
  const dispose = await installLifecycle((value) => active.push(value), undefined, doc, host);
  host.dispatchEvent(new Event('pagehide')); host.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(active, [true, false, true]); dispose();
});
