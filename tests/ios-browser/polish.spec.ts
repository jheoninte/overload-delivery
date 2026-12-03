import { test, expect } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { OrthographicCamera, Vector3 } from 'three';

test('real iOS delivery keeps next-stage key beside the receipt', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?lang=ko');
  await page.waitForTimeout(2000);
  // Project world coordinates through the documented starting camera; no game state injection.
  const width = 390, height = 844, scale = width / 13.2;
  const view = new OrthographicCamera(-width / scale / 2, width / scale / 2, height / scale / 2, -height / scale / 2, .1, 240);
  const targetY = (height * .64 - height / 2) / scale / Math.cos(Math.atan2(10, 29));
  view.position.set(1.9 + 7, targetY + 10, 28); view.lookAt(1.9, targetY, 0); view.updateMatrixWorld(true);
  const project = (x: number, y: number) => { const p = new Vector3(x, y, 0).project(view); return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2 }; };
  const from = project(-.9, 1.4), to = project(4.3, 2.5);
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 18 }); await page.mouse.up();
  await expect(page.locator('#go')).toBeEnabled();
  await page.locator('#go').tap();
  await page.evaluate(() => {
    document.body.style.setProperty('--safe-top', '59px');
    document.body.style.setProperty('--safe-bottom', '34px');
  });
  await expect(page.locator('#reverse .brake-icon')).toBeVisible();
  await expect(page.locator('#gas .gas-icon')).toBeVisible();
  await expect(page.locator('#reverse > span')).toBeHidden();
  await expect(page.locator('#gas > span')).toBeHidden();
  const gas = await page.locator('#gas').boundingBox();
  expect(gas!.y + gas!.height).toBeLessThanOrEqual(844 - 46);
  await page.mouse.move(gas!.x + gas!.width / 2, gas!.y + gas!.height / 2); await page.mouse.down();
  await expect(page.locator('#gas')).toHaveClass(/pressed/);
  await expect.poll(async () => Number(await page.locator('#speed').textContent())).toBeGreaterThan(1);
  await page.screenshot({ path: 'artifacts/ios-portrait-driving.png' });
  await page.mouse.up(); await expect(page.locator('#gas')).not.toHaveClass(/pressed/);
  const brake = await page.locator('#reverse').boundingBox();
  await page.mouse.move(brake!.x + brake!.width / 2, brake!.y + brake!.height / 2); await page.mouse.down();
  await expect(page.locator('#reverse')).toHaveClass(/pressed/);
  await page.mouse.up(); await expect(page.locator('#reverse')).not.toHaveClass(/pressed/);
  const deadline = Date.now() + 85000;
  while (Date.now() < deadline && !await page.locator('#garage').isVisible()) {
    if (Number(await page.locator('#speed').textContent()) < 19) await page.keyboard.down('d');
    else await page.keyboard.up('d');
    await page.waitForTimeout(160);
  }
  await page.keyboard.up('d');
  await expect(page.locator('.garage-next')).toBeInViewport();
  await expect(page.locator('.garage-close')).toHaveCount(0);
  await expect(page.locator('.delivery-receipt .coin-icon')).toBeVisible();
  const receipt = await page.locator('.delivery-receipt').boundingBox(), next = await page.locator('.garage-next').boundingBox();
  expect(next!.y - receipt!.y - receipt!.height).toBeLessThanOrEqual(16);
  await page.screenshot({ path: 'artifacts/ios-polish-delivery.png' });
  await page.locator('.garage-next').tap();
  await expect(page.locator('#stage-select')).toHaveValue('2');
});

test('iOS enamel UI keeps result actions compact and upgrades persist across phone sizes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('overload-delivery.progress.v1')) localStorage.setItem('overload-delivery.progress.v1', JSON.stringify({
      version: 1, coins: 126, levels: { engine: 1, suspension: 1, bed: 1, tires: 1 }, cleared: [1], serial: 1, active: null,
      lastReceipt: { id: 1, stage: 1, baseReward: 30, items: ['box', 'box', 'box'], coins: 126, replay: false, doubled: false },
    }));
  });
  await page.goto('/?lang=ko');
  await expect(page.locator('body')).toHaveClass(/ios-app/);
  await expect(page.locator('#coins')).toHaveText('126');
  await page.screenshot({ path: 'artifacts/ios-polish-loading.png' });
  await page.locator('#garage-open').tap();
  await expect(page.locator('.delivery-receipt strong')).toHaveText('+126');
  await expect(page.locator('.garage-close')).toHaveCount(0);
  await expect(page.locator('[data-upgrade="engine"]')).toHaveText('100');
  await expect(page.locator('[data-upgrade="engine"]')).toHaveAccessibleName(/엔진.*100/);
  const source = await readFile('.agents/skills/oil-ui/scripts/shoot.mjs', 'utf8');
  const lint = source.slice(source.indexOf('function lintPage() {'), source.indexOf('\nasync function lint()'));
  const audits = [];
  for (const viewport of [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 430, height: 932 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.locator('#garage').evaluate((el) => { el.scrollTop = 0; });
    // A historical receipt must not offer a next-stage action for an unfinished run.
    await expect(page.locator('.garage-next')).toBeHidden();
    const bounds = await page.locator('.delivery-receipt').boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    const receipt = await page.locator('.delivery-receipt').boundingBox();
    const note = await page.locator('.garage-note').boundingBox();
    expect(note!.y - receipt!.y - receipt!.height).toBeLessThanOrEqual(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const issues = await page.evaluate('(' + lint + ')()');
    audits.push({ viewport, lint: issues });
    expect(issues).toEqual([]);
    await page.screenshot({ path: `artifacts/ios-polish-result-${viewport.width}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-upgrade="engine"]').tap();
  await expect(page.locator('.garage-wallet strong')).toHaveText('26');
  await page.reload();
  await expect(page.locator('#coins')).toHaveText('26');
  await page.locator('#garage-open').tap();
  await expect(page.locator('.upgrade-engine .level-badge')).toContainText('2');
  await page.locator('.garage-done').tap();
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.screenshot({ path: 'artifacts/ios-polish-reduced-motion.png' });
  await mkdir('.oil-ui/ios-polish', { recursive: true });
  await writeFile('.oil-ui/ios-polish/audit.json', JSON.stringify({ audits, errors }, null, 2));
  expect(errors).toEqual([]);
});

test('portrait HUD and dialogs stay inside simulated notch and home-indicator insets', async ({ page }) => {
  await page.goto('/?lang=ko');
  await page.evaluate(() => {
    document.body.style.setProperty('--safe-top', '59px');
    document.body.style.setProperty('--safe-bottom', '34px');
    document.body.style.setProperty('--safe-left', '0px');
    document.body.style.setProperty('--safe-right', '0px');
  });
  for (const selector of ['.brand', '.top-controls', '.wallet-bar']) {
    const box = await page.locator(selector).boundingBox(); expect(box!.y).toBeGreaterThanOrEqual(71);
  }
  const stage = await page.locator('.stage-picker').boundingBox(), wallet = await page.locator('.wallet-bar').boundingBox();
  const overlapWidth = Math.min(stage!.x + stage!.width, wallet!.x + wallet!.width) - Math.max(stage!.x, wallet!.x);
  const overlapHeight = Math.min(stage!.y + stage!.height, wallet!.y + wallet!.height) - Math.max(stage!.y, wallet!.y);
  expect(overlapWidth <= 0 || overlapHeight <= 0).toBe(true);
  const dashboard = await page.locator('.dashboard').boundingBox();
  expect(dashboard!.y + dashboard!.height).toBeLessThanOrEqual(844 - 46);
  await page.screenshot({ path: 'artifacts/ios-portrait-safe-area.png' });
  await page.locator('#garage-open').tap();
  const garage = await page.locator('#garage').boundingBox();
  expect(garage!.y).toBeGreaterThanOrEqual(71);
  expect(garage!.y + garage!.height).toBeLessThanOrEqual(844 - 46);
  // No receipt: ordinary garage still has its close action.
  await expect(page.locator('.garage-close')).toBeVisible();
  await page.locator('.garage-close').tap();
  await page.locator('#settings').tap();
  const settings = await page.locator('.pause-veil > div').boundingBox();
  expect(settings!.y).toBeGreaterThanOrEqual(71);
  expect(settings!.y + settings!.height).toBeLessThanOrEqual(844 - 46);
});
