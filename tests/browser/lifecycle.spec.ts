import { test, expect } from '@playwright/test';

test('native interruption clears controls, freezes physics and requires explicit resume', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const host = window as unknown as Record<string, unknown>;
    host.webkit = { messageHandlers: { bridge: {} } };
    host.Capacitor = {
      PluginHeaders: [{ name: 'App', methods: [{ name: 'getState', rtype: 'promise' }, { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' }] }],
      nativePromise: async () => ({ isActive: true }),
      nativeCallback: (_plugin: string, _method: string, _options: unknown, listener: (state: { isActive: boolean }) => void) => {
        window.addEventListener('ios-test-state', (event) => listener({ isActive: (event as CustomEvent<boolean>).detail }));
        return 'test-listener';
      },
    };
    // Native builds must ignore even an accidentally injected web platform SDK.
    host.PokiSDK = { init: () => { throw new Error('Native app called Poki'); }, getLanguage: () => { throw new Error('Native app queried Poki'); } };
  });
  await page.goto('/?debug=1');
  await expect(page.locator('#paused')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().sdk.state)).toBe('unavailable');
  await page.locator('#resume').click();
  await page.locator('#game').focus();
  await page.keyboard.down('KeyD');
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().controls.throttle)).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ios-test-state', { detail: false })));
  const stopped = await page.evaluate(() => window.__OVERLOAD__.snapshot());
  expect(stopped.controls.throttle).toBe(0); expect(stopped.paused).toBe(true); expect(stopped.sdk.audioMuted).toBe(true);
  await page.waitForTimeout(350);
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).ticks).toBe(stopped.ticks);
  await page.locator('#resume').click(); // visible document alone must not override native inactive
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).paused).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ios-test-state', { detail: true })));
  await page.waitForTimeout(150);
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).ticks).toBe(stopped.ticks);
  await page.keyboard.up('KeyD'); await page.locator('#resume').click();
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().ticks)).toBeGreaterThan(stopped.ticks);
  expect(errors).toEqual([]);
});

test('page cache return keeps the game paused and releases an in-progress cargo drag', async ({ page }) => {
  await page.goto('/?debug=1');
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().cargo.length)).toBeGreaterThan(0);
  const point = await page.evaluate(() => {
    const cargo = window.__OVERLOAD__.snapshot().cargo[0]!;
    return window.__OVERLOAD__.screenPoint(cargo.x, cargo.y);
  });
  await page.mouse.move(point.x, point.y); await page.mouse.down();
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().grabbed)).not.toBe(null);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).grabbed).toBe(null);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page.locator('#paused')).toBeVisible();
  await page.mouse.up(); await page.locator('#resume').click();
  await expect(page.locator('#paused')).toBeHidden();
});
