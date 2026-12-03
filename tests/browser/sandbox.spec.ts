import { test, expect, type Page } from '@playwright/test';
import type { Sandbox } from '../../src/game/physics/sandbox';
import { STAGES } from '../../src/game/levels/stages';
import { SAVE_KEY, type Progress } from '../../src/game/state/progress';
import { DEFAULT_UPGRADES } from '../../src/game/state/upgrades';
import type { SoundEngine } from '../../src/game/audio/sfx';
import { mkdir, writeFile } from 'node:fs/promises';

type Snapshot = ReturnType<Sandbox['snapshot']> & {
  audio: ReturnType<SoundEngine['snapshot']>;
  sdk: { state: string; adPending: boolean; audioMuted: boolean };
  progress: Progress;
  paused: boolean; camera: { x: number; y: number; scale: number };
  controls: { throttle: number; tilt: number };
  render: { backend: string; stageId: number; cargoModels: number; movingSurfaces: number; drawCalls: number; triangles: number; impacts: number; emitted: number; particles: number; turboVisible: boolean };
};
declare global {
  interface Window {
    __OVERLOAD__: {
      snapshot(): Snapshot;
      screenPoint(x: number, y: number): { x: number; y: number };
    };
  }
}

const state = (page: Page) => page.evaluate(() => window.__OVERLOAD__.snapshot());
const screen = (page: Page, point: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => window.__OVERLOAD__.screenPoint(x, y), point);

test('pointer input between a world reset and the next render stays safe', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  await expect.poll(async () => (await state(page)).render.cargoModels).toBe(4);
  await page.evaluate(() => {
    const select = document.querySelector<HTMLSelectElement>('#stage-select')!;
    const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
    for (const stage of ['15', '1', '4']) {
      select.value = stage;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      // Same JS task: no animation frame has bound the replacement cargo yet.
      canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 400, clientY: 300, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }));
    }
  });
  await expect.poll(async () => (await state(page)).render.stageId).toBe(4);
  expect((await state(page)).render.cargoModels).toBe(6);
  expect(errors).toEqual([]);
});

async function loadOneBox(page: Page, touch = false): Promise<void> {
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(90);
  const snapshot = await state(page);
  const cargo = snapshot.cargo.at(-1)!;
  const from = await screen(page, cargo);
  const client = touch ? await page.context().newCDPSession(page) : null;
  if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  else { await page.mouse.move(from.x, from.y); await page.mouse.down(); }
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  if (!touch) await page.keyboard.press('r');
  for (const point of [
    { x: cargo.x, y: 4.6 },
    { x: snapshot.truck.x - 0.8, y: 4.6 },
    { x: snapshot.truck.x - 0.8, y: 3 },
  ]) {
    const target = await screen(page, point);
    if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target.x, y: target.y, id: 1 }] });
    else await page.mouse.move(target.x, target.y, { steps: 12 });
    await expect.poll(async () => {
      const box = (await state(page)).cargo[cargo.id]!;
      return Math.hypot(box.x - point.x, box.y - point.y - (touch ? .9 : 0));
    }).toBeLessThan(0.18);
  }
  if (client) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
  await expect.poll(async () => (await state(page)).loaded).toBe(1);
  await expect(page.locator('#go')).toBeEnabled();
}

test('sliders tune existing physics live, pause safely and retain values on reset', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(20);
  await page.locator('#frequency').focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#frequency-value')).toHaveText('2.4 Hz');
  await page.locator('#damping').focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
  await page.locator('#friction').focus();
  await page.keyboard.press('End');
  let snapshot = await state(page);
  expect(snapshot.joints.every((joint) => joint.frequency === 2.4 && joint.damping === 0.3)).toBe(true);
  expect(snapshot.cargo.every((box) => box.friction === 1.5)).toBe(true);
  expect(snapshot.mode).toBe('loading');
  expect(Math.abs(snapshot.truck.x - 5)).toBeLessThan(0.4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#paused')).toBeVisible();
  const ticks = (await state(page)).ticks;
  await page.setViewportSize({ width: 1180, height: 760 });
  await expect(page.locator('#game')).toHaveJSProperty('width', 1180);
  await page.screenshot({ path: 'artifacts/visual-upgrade-paused-resize.png' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('#friction').focus();
  await page.keyboard.press('Home');
  expect((await state(page)).cargo.every((box) => box.friction === 0)).toBe(true);
  await page.waitForTimeout(250);
  expect((await state(page)).ticks).toBe(ticks);
  await page.keyboard.press('Escape');
  await expect(page.locator('#paused')).toBeHidden();
  if (!await page.locator('#paused').isVisible()) await page.locator('#settings').click();
  await page.locator('#restart').click();
  snapshot = await state(page);
  expect(snapshot.tuning).toEqual({ frequency: 2.4, damping: 0.3, friction: 0 });
  expect(snapshot.grabbed).toBeNull();
  await page.locator('#defaults').click();
  expect((await state(page)).tuning).toEqual({ frequency: 4, damping: 0.6, friction: 0.75 });
  await page.locator('#wireframe').check();
  await page.screenshot({ path: 'artifacts/visual-upgrade-debug.png' });
  expect(errors).toEqual([]);
});

test('real pointer loading, rotation, driving, camera and pause work together', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  await loadOneBox(page);
  await page.screenshot({ path: 'artifacts/visual-upgrade-desktop.png' });
  const counters = await page.evaluate(() => ['#coins', '#cargo-count', '#help-text'].map((selector, i) => {
    const e = document.querySelector<HTMLElement>(selector)!, r = e.getBoundingClientRect();
    return { number: i + 1, text: e.innerText, x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  await mkdir('.oil-ui/economy-audit', { recursive: true });
  await writeFile('.oil-ui/economy-audit/loading.json', JSON.stringify({ counters }, null, 2));
  const start = await state(page);
  await page.locator('#go').click();
  await page.keyboard.down('d');
  await expect.poll(async () => (await state(page)).controls.throttle).toBe(1);
  await expect.poll(async () => (await state(page)).audio.engineActive).toBe(true);
  await expect.poll(async () => (await state(page)).truck.x, { timeout: 8000 }).toBeGreaterThan(start.truck.x + 9);
  await page.keyboard.up('d');
  const driving = await state(page);
  expect(driving.mode).toBe('driving');
  expect(driving.camera.x).toBeGreaterThan(start.camera.x + 5);
  await page.keyboard.press('Space');
  const paused = await state(page);
  await page.waitForTimeout(200);
  expect((await state(page)).ticks).toBe(paused.ticks);
  expect((await state(page)).audio.engineActive).toBe(false);
  expect((await state(page)).audio.voices).toBe(0);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(paused.ticks);
  await page.screenshot({ path: 'artifacts/visual-upgrade-driving.png' });
  if (!await page.locator('#paused').isVisible()) await page.locator('#settings').click();
  await page.locator('#restart').click();
  expect((await state(page)).mode).toBe('loading');
  expect((await state(page)).truck.x).toBeCloseTo(5, 1);
  expect(errors).toEqual([]);
});

test('compact and touch layouts keep the tuning panel and controls usable', async ({ browser }) => {
  for (const viewport of [{ width: 640, height: 360 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, hasTouch: viewport.width < 600, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/?debug=1&lang=ko');
    await page.screenshot({ path: `artifacts/visual-upgrade-${viewport.width}.png` });
    await page.locator('#tuning-panel summary').click();
    await expect(page.locator('#friction')).toBeVisible();
    const panel = await page.locator('#tuning-panel').boundingBox();
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(viewport.width);
    expect(panel!.x).toBeGreaterThan(viewport.width / 2 - 20);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await page.screenshot({ path: `artifacts/visual-upgrade-${viewport.width}-tuning.png` });
    await page.locator('#tuning-panel summary').click();
    if (viewport.width < 600) {
      await loadOneBox(page, true);
      await page.locator('#go').tap();
      await expect(page.locator('#gas')).toBeEnabled();
      const startX = (await state(page)).truck.x;
      const pedal = await page.locator('#gas').boundingBox();
      // A real touch sequence, rather than directly invoking a game method.
      const client = await context.newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pedal!.x + 40, y: pedal!.y + 30 }] });
      await expect.poll(async () => (await state(page)).truck.x).toBeGreaterThan(startX + 1);
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(page.locator('#gas')).not.toHaveClass(/pressed/);
    }
    expect(errors).toEqual([]);
    await context.close();
  }
});

test('all stage selections rebuild matching cargo and terrain models and preserve tuning', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  for (const stage of STAGES) {
    await page.locator('#stage-select').selectOption(String(stage.id));
    await expect.poll(async () => (await state(page)).render.stageId).toBe(stage.id);
    const snapshot = await state(page);
    expect(snapshot.stageId).toBe(stage.id);
    expect(snapshot.cargo.length).toBe(stage.cargoPool.length + (stage.id === 15 ? 1 : 0));
    expect(snapshot.render.cargoModels).toBe(snapshot.cargo.length);
    expect(snapshot.render.movingSurfaces).toBe(snapshot.movingSurfaces.length);
    expect(snapshot.mode).toBe('loading');
    expect(snapshot.tuning).toEqual({ frequency: 4, damping: 0.6, friction: 0.75 });
    if ([4, 8, 15].includes(stage.id)) await page.screenshot({ path: `artifacts/stage-${stage.id}-loading.png` });
  }
  await page.locator('#stage-select').selectOption('4');
  await expect.poll(async () => (await state(page)).render.stageId).toBe(4);
  await loadOneBox(page);
  await page.locator('#go').click();
  await page.keyboard.down('d');
  await expect.poll(async () => (await state(page)).truck.x, { timeout: 15_000 }).toBeGreaterThan(37);
  await page.keyboard.up('d');
  await page.screenshot({ path: 'artifacts/stage-4-bridge.png' });
  expect(errors).toEqual([]);
});

test('garage purchases persist, apply to physics, respect costs and support keyboard closing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Seed earned coins only as an explicit test fixture. Purchases use actual UI.
  await page.addInitScript(({ key, levels }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, coins: 1000, levels, cleared: [], serial: 0, active: null }));
  }, { key: SAVE_KEY, levels: DEFAULT_UPGRADES });
  await page.goto('/?debug=1&lang=ko');
  await page.locator('#garage-open').click();
  await expect(page.locator('#garage')).toBeVisible();
  await page.locator('[data-upgrade="engine"]').click();
  await expect(page.locator('.garage-wallet strong')).toHaveText('900');
  await page.locator('[data-upgrade="suspension"]').click();
  expect((await state(page)).joints[0]).toMatchObject({ frequency: 4.2, damping: .63 });
  await page.locator('[data-upgrade="bed"]').click();
  await page.locator('[data-upgrade="tires"]').click();
  expect((await state(page)).stats.bed.length).toBe(3.62);
  expect((await state(page)).stats.tires.radius).toBe(.51);
  await page.keyboard.press('Escape');
  await expect(page.locator('#garage')).not.toBeVisible();
  expect((await state(page)).paused).toBe(false);
  await page.reload();
  await expect(page.locator('#coins')).toHaveText('600');
  expect((await state(page)).levels).toEqual({ engine: 2, suspension: 2, bed: 2, tires: 2 });
  await page.locator('#garage-open').click();
  await page.locator('[data-upgrade="engine"]').click();
  await expect(page.locator('[data-upgrade="engine"]')).toBeDisabled();
  await expect(page.locator('.garage-wallet strong')).toHaveText('380');
  expect((await state(page)).levels.engine).toBe(3);
  await page.screenshot({ path: 'artifacts/garage-purchased.png' });
  expect(errors).toEqual([]);
});

test('denied browser storage shows session-only status and garage remains usable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }));
  await page.goto('/?debug=1&lang=ko');
  await expect(page.locator('#save-status')).toHaveText('저장 불가 · 이 창에서만 유지');
  await page.locator('#garage-open').click();
  await expect(page.locator('[data-upgrade="engine"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  expect((await state(page)).paused).toBe(false);
});

test('Lv4, Lv7 and Lv10 truck models render and the final engine drives with upgraded parts', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  for (const level of [4, 7, 10]) {
    await page.evaluate(({ key, level }) => localStorage.setItem(key, JSON.stringify({ version: 1, coins: 0,
      levels: { engine: level, suspension: level, bed: level, tires: level }, cleared: [], serial: 0, active: null })), { key: SAVE_KEY, level });
    await page.reload();
    await expect.poll(async () => (await state(page)).render.cargoModels).toBe(4);
    expect((await state(page)).levels.engine).toBe(level);
    await page.screenshot({ path: `artifacts/truck-level-${level}.png` });
  }
  await loadOneBox(page);
  await page.locator('#go').click(); await page.keyboard.down('d');
  await expect.poll(async () => (await state(page)).truck.vx).toBeGreaterThan(2);
  await expect.poll(async () => (await state(page)).render.turboVisible).toBe(true);
  await page.screenshot({ path: 'artifacts/truck-level-10-turbo.png' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await state(page)).render.turboVisible).toBe(false);
  await page.keyboard.up('d'); expect(errors).toEqual([]);
});

test('real ST01 delivery opens a receipt, credits once and keeps coins after reload', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?debug=1&lang=ko');
  await loadOneBox(page);
  await page.locator('#go').click();
  const deadline = Date.now() + 85000;
  while (Date.now() < deadline && !(await state(page)).arrived) {
    const snapshot = await state(page);
    if (snapshot.truck.vx < 5.4) await page.keyboard.down('d');
    else await page.keyboard.up('d');
    await page.waitForTimeout(160);
  }
  await page.keyboard.up('d');
  await expect(page.locator('.delivery-receipt')).toBeVisible();
  await expect(page.locator('.delivery-receipt strong')).toHaveText('+30 코인');
  expect((await state(page)).audio.played.combo).toBe(1);
  await expect(page.locator('#coins')).toHaveText('30');
  await expect(page.locator('.garage-next')).toBeInViewport();
  await page.screenshot({ path: 'artifacts/delivery-receipt.png' });
  await page.locator('.garage-next').click();
  await expect(page.locator('#stage-select')).toHaveValue('2');
  await page.reload();
  await expect(page.locator('#coins')).toHaveText('30');
  expect((await state(page)).progress.cleared).toContain(1);
  expect(errors).toEqual([]);
});
