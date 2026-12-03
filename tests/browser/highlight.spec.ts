import { test, expect } from '@playwright/test';

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`glowing drop outline is readable in both states at ${viewport.width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.setViewportSize(viewport);
    await page.goto('/?lang=ko');
    const state = () => page.evaluate(() => window.__OVERLOAD__.snapshot());
    await expect.poll(async () => (await state()).ticks).toBeGreaterThan(100);
    const cargo = (await state()).cargo.at(-1)!;
    const from = await page.evaluate((p) => window.__OVERLOAD__.screenPoint(p.x, p.y), cargo);
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    await expect.poll(async () => (await state()).grabbed).toBe(cargo.id);
    const target = await page.evaluate(() => window.__OVERLOAD__.screenPoint(4.2, 3.4));
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await expect.poll(async () => (await state()).packing?.isValidDrop).toBe(true);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `artifacts/highlight-${viewport.width}-valid.png` });
    // A still pointer must keep the breathing halo alive without moving the body.
    const before = (await state()).packing!.worldPos;
    await page.waitForTimeout(400);
    expect((await state()).packing!.worldPos).toEqual(before);
    const invalid = await page.evaluate(() => window.__OVERLOAD__.screenPoint(.8, 3.4));
    await page.mouse.move(invalid.x, invalid.y, { steps: 8 });
    await expect.poll(async () => (await state()).packing?.isValidDrop).toBe(false);
    await page.screenshot({ path: `artifacts/highlight-${viewport.width}-invalid.png` });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.screenshot({ path: `artifacts/highlight-${viewport.width}-reduced.png` });
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await state()).loaded).toBe(1);
    expect((await state()).grabbed).toBeNull();
    await page.screenshot({ path: `artifacts/highlight-${viewport.width}-released.png` });
    expect(errors).toEqual([]);
  });
}
