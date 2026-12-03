import { test, expect, type Page } from '@playwright/test';

const state = (page: Page) => page.evaluate(() => window.__OVERLOAD__.snapshot());
const screen = (page: Page, p: { x: number; y: number }) => page.evaluate((p) => window.__OVERLOAD__.screenPoint(p.x, p.y), p);

test('a stock truck loads three parcels across its bed with forgiving edge placement', async ({ page }) => {
  await page.goto('/?lang=ko');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(90);
  const initial = await state(page);
  let left = initial.truck.x + .9 - initial.stats.bed.length + .15;
  for (const [index, cargo] of [...initial.cargo].reverse().slice(0, 3).entries()) {
    const current = (await state(page)).cargo[cargo.id]!;
    const from = await screen(page, current);
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
    const target = await screen(page, {
      x: left + cargo.width / 2 - (index === 0 ? .16 : 0),
      y: (await state(page)).truck.y + .43 + cargo.height / 2 - .08,
    });
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await expect.poll(async () => (await state(page)).packing?.isValidDrop).toBe(true);
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).loaded).toBe(index + 1);
    left += cargo.width + .065;
  }
  await page.screenshot({ path: 'artifacts/packing-wide-bed-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/packing-wide-bed-mobile.png' });
  await page.locator('#go').click();
  await expect.poll(async () => (await state(page)).mode).toBe('driving');
});

test('ghost preview, Space rotation, invalid return and pointer cancellation work through real input', async ({ page }) => {
  await page.goto('/?debug=1&lang=ko');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(60);
  const cargo = (await state(page)).cargo.at(-1)!;
  const from = await screen(page, cargo);
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  expect((await state(page)).cargo[cargo.id]!.active).toBe(false);
  await page.keyboard.press('Space');
  expect((await state(page)).paused).toBe(false);
  expect((await state(page)).packing!.rotationSteps).toBe(1);
  const target = await screen(page, { x: 4.2, y: 3.2 });
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await expect.poll(async () => (await state(page)).packing?.isValidDrop).toBe(true);
  await page.screenshot({ path: 'artifacts/packing-desktop-ghost.png' });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).loaded).toBe(1);
  const onTruck = (await state(page)).cargo[cargo.id]!;
  const pick = await screen(page, onTruck);
  await page.mouse.move(pick.x, pick.y); await page.mouse.down();
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  await page.mouse.move(40, 200); await page.mouse.up();
  await expect.poll(async () => (await state(page)).grabbed).toBeNull();
  expect((await state(page)).cargo[cargo.id]!.x).toBeLessThan(0);
  await page.waitForTimeout(500);
  const returned = await screen(page, (await state(page)).cargo[cargo.id]!);
  await page.mouse.move(returned.x, returned.y); await page.mouse.down();
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  await page.mouse.move(target.x, target.y);
  await page.evaluate(() => document.querySelector('#game')!.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
  await page.mouse.up();
  expect((await state(page)).cargo[cargo.id]!.x).toBeLessThan(0);
  expect((await state(page)).grabbed).toBeNull();
});

test('touch ghost clears the finger and rotates with a second finger before gentle drop', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/?debug=1&lang=ko');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(60);
  const cargo = (await state(page)).cargo.at(-1)!;
  const from = await screen(page, cargo);
  const client = await context.newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  const target = await screen(page, { x: 4.2, y: 2.5 });
  const finger = { ...target, id: 1 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
  await expect.poll(async () => (await state(page)).packing?.isValidDrop).toBe(true);
  expect((await state(page)).packing!.worldPos.y).toBeCloseTo(3.4, 1);
  const rotate = await page.locator('#rotate').boundingBox();
  expect(rotate!.width).toBeGreaterThanOrEqual(48);
  const second = { x: rotate!.x + rotate!.width / 2, y: rotate!.y + rotate!.height / 2, id: 2 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger, second] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [second] });
  await expect.poll(async () => (await state(page)).packing?.rotationSteps).toBe(1);
  const help = await page.locator('#help').boundingBox();
  expect(rotate!.y + rotate!.height + 8).toBeLessThanOrEqual(help!.y);
  await page.screenshot({ path: 'artifacts/packing-mobile-ghost.png' });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await state(page)).loaded).toBe(1);
  await expect(page.locator('#rotate')).toBeHidden();
  await context.close();
});
