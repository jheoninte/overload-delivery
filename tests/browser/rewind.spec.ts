import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

declare global { interface Window { __AD_TEST__: { calls: string[]; resolve?: (result: boolean) => void; reject?: () => void } } }
const snapshot = (page: Page) => page.evaluate(() => window.__OVERLOAD__.snapshot());

async function auditFailure(page: Page, name: string): Promise<void> {
  // Run Oil UI's unmodified, self-contained readability check on the live state.
  const source = await readFile('.agents/skills/oil-ui/scripts/shoot.mjs', 'utf8');
  const lint = source.slice(source.indexOf('function lintPage() {'), source.indexOf('\nasync function lint()'));
  const issues = await page.evaluate('(' + lint + ')()');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await mkdir('.oil-ui/rewind-audit', { recursive: true });
  await writeFile(`.oil-ui/rewind-audit/${name}.json`, JSON.stringify({ viewport: page.viewportSize(), lint: issues, overflow }, null, 2));
  expect(issues).toEqual([]); expect(overflow).toBe(false);
}

async function failureFixture(page: Page): Promise<void> {
  // Only the test response is instrumented: move the real truck into a pit after
  // 3s of recorded driving. Production source/probes expose no mutation hook.
  await page.route('**/src/game/physics/sandbox.ts*', async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({ response, body: source + `
const fixtureSeen = new WeakSet();
const fixtureStep = Sandbox.prototype.step;
Sandbox.prototype.step = function(input) {
  fixtureStep.call(this, input);
  if (this.mode === 'driving' && this.history.size >= 30 && !fixtureSeen.has(this)) {
    fixtureSeen.add(this);
    for (const body of [this.truck.chassis, ...this.truck.wheels, ...this.loadedCargo().map(c => c.body)]) {
      body.setTransform({x: body.getPosition().x, y: body.getPosition().y - 7}, body.getAngle());
    }
  }
};` });
  });
}
async function loadAndFail(page: Page): Promise<void> {
  await page.goto('/?debug=1&lang=ko');
  await expect.poll(async () => (await snapshot(page)).ticks).toBeGreaterThan(90);
  const cargo = (await snapshot(page)).cargo.at(-1)!;
  const from = await page.evaluate(({ x, y }) => window.__OVERLOAD__.screenPoint(x, y), cargo);
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await expect.poll(async () => (await snapshot(page)).grabbed).toBe(cargo.id);
  for (const point of [{ x: cargo.x, y: 4.6 }, { x: 4.5, y: 4.6 }, { x: 4.5, y: 3 }]) {
    const target = await page.evaluate(({ x, y }) => window.__OVERLOAD__.screenPoint(x, y), point);
    await page.mouse.move(target.x, target.y, { steps: 10 });
    await expect.poll(async () => { const current = (await snapshot(page)).cargo[cargo.id]!; return Math.hypot(current.x - point.x, current.y - point.y); }).toBeLessThan(.2);
  }
  await page.mouse.up();
  await expect.poll(async () => (await snapshot(page)).loaded).toBe(1);
  await page.waitForTimeout(350); // Let the released parcel finish its first landing.
  await expect.poll(async () => {
    if ((await snapshot(page)).mode === 'loading' && await page.locator('#go').isEnabled()) await page.locator('#go').click();
    return (await snapshot(page)).mode;
  }).toBe('driving');
  await expect(page.locator('#failure')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#rewind')).toBeEnabled();
}

test('rewarded rewind handles denial/error/success, mutes ads and restores stopped bodies', async ({ page }) => {
  test.setTimeout(70000);
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const harness = window.__AD_TEST__ = { calls: [] } as Window['__AD_TEST__'];
    window.PokiSDK = {
      init: async () => { harness.calls.push('init'); }, gameLoadingFinished: () => harness.calls.push('loaded'),
      gameplayStart: () => harness.calls.push('start'), gameplayStop: () => harness.calls.push('stop'),
      rewardedBreak: () => { harness.calls.push('ad'); return new Promise<boolean>((resolve, reject) => { harness.resolve = resolve; harness.reject = () => reject(new Error('network fixture')); }); },
    };
  });
  await failureFixture(page); await loadAndFail(page);
  const failed = await snapshot(page), coins = failed.progress.coins;
  await auditFailure(page, 'desktop');
  await page.screenshot({ path: 'artifacts/rewind-failure.png' });
  await page.locator('#rewind').click();
  await expect.poll(async () => (await snapshot(page)).sdk.adPending).toBe(true);
  await expect(page.locator('#failure')).not.toBeVisible();
  expect((await snapshot(page)).sdk.audioMuted).toBe(true);
  expect((await snapshot(page)).audio.voices).toBe(0);
  expect((await snapshot(page)).audio.engineActive).toBe(false);
  await page.waitForTimeout(220); expect((await snapshot(page)).ticks).toBe(failed.ticks);
  await page.evaluate(() => window.__AD_TEST__.resolve!(false));
  await expect(page.locator('.failure-status')).toContainText('확인되지');
  expect((await snapshot(page)).mode).toBe('failed');
  expect((await snapshot(page)).sdk.audioMuted).toBe(false);
  await page.locator('#rewind').click();
  await expect.poll(async () => (await snapshot(page)).sdk.adPending).toBe(true);
  await page.evaluate(() => window.__AD_TEST__.reject!());
  await expect(page.locator('#rewind')).toBeEnabled(); expect((await snapshot(page)).mode).toBe('failed');
  await page.locator('#rewind').click();
  await expect.poll(async () => (await snapshot(page)).sdk.adPending).toBe(true);
  await page.evaluate(() => window.__AD_TEST__.resolve!(true));
  await page.waitForFunction(() => window.__OVERLOAD__.snapshot().mode === 'rewinding');
  await page.screenshot({ path: 'artifacts/rewind-vhs.png' });
  await page.waitForFunction(() => window.__OVERLOAD__.snapshot().mode === 'recovery');
  const restored = await snapshot(page);
  expect(restored.truck.vx).toBe(0); expect(restored.truck.vy).toBe(0);
  expect(restored.wheels.every((wheel) => wheel.vx === 0 && wheel.vy === 0)).toBe(true);
  expect(restored.controls.throttle).toBe(0);
  expect(restored.rewind.frames).toBe(0); expect(restored.progress.coins).toBe(coins);
  expect(restored.audio.played.rewind).toBe(1);
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).mode).toBe('driving');
  await expect.poll(async () => (await snapshot(page)).truck.vx).toBeGreaterThan(.3); await page.keyboard.up('d');
  expect(await page.evaluate(() => window.__AD_TEST__.calls)).toEqual(['init', 'loaded', 'start', 'stop', 'ad', 'ad', 'ad', 'start']);
  expect(errors).toEqual([]);
});

test('local practice is explicitly ad-free, mobile retry resets history and reduced motion retains rewind', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await failureFixture(page); await loadAndFail(page);
  await expect(page.locator('#rewind')).toHaveText('되감기 연습 · 광고 없음');
  await auditFailure(page, 'mobile');
  await page.screenshot({ path: 'artifacts/rewind-mobile-failure.png' });
  await page.setViewportSize({ width: 640, height: 360 }); await auditFailure(page, 'landscape');
  await page.screenshot({ path: 'artifacts/rewind-landscape-failure.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#failure-retry').click();
  expect((await snapshot(page)).mode).toBe('loading'); expect((await snapshot(page)).rewind.frames).toBe(0);
  expect((await snapshot(page)).progress.coins).toBe(10);
  await expect(page.locator('#help-title')).toContainText('위로금 10');
  await loadAndFail(page); await page.locator('#rewind').click();
  await page.waitForFunction(() => window.__OVERLOAD__.snapshot().mode === 'recovery' || window.__OVERLOAD__.snapshot().mode === 'driving');
  expect((await snapshot(page)).sdk.adPending).toBe(false);
  expect((await snapshot(page)).failureReason).toBeNull();
  expect((await snapshot(page)).progress.coins, 'rewind must not claim a second failure consolation').toBe(10);
});
