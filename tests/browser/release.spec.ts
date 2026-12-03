import { test, expect, type Page } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
const state = (page: Page) => page.evaluate(() => window.__OVERLOAD__.snapshot());
async function audit(page: Page, name: string): Promise<void> {
  const source = await readFile('.agents/skills/oil-ui/scripts/shoot.mjs', 'utf8');
  const lint = source.slice(source.indexOf('function lintPage() {'), source.indexOf('\nasync function lint()'));
  const issues = await page.evaluate('(' + lint + ')()');
  await mkdir('.oil-ui/release-checks', { recursive: true });
  await writeFile(`.oil-ui/release-checks/${name}.json`, JSON.stringify(issues, null, 2));
  expect(issues).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
}

test('normal game hides debug, supports six required languages plus Korean, and remembers choices', async ({ page }) => {
  await page.goto('/?lang=en');
  await expect(page.locator('#tuning-panel')).toBeHidden();
  await expect(page.locator('#restart')).toBeHidden();
  await expect(page.locator('#gas')).toBeHidden();
  await expect(page.locator('#go')).toHaveText('Load a parcel');
  await page.locator('#settings').click();
  for (const [language, label] of [['en', 'Language'], ['fr', 'Langue'], ['it', 'Lingua'], ['de', 'Sprache'], ['es', 'Idioma'], ['tr', 'Dil'], ['ko', '언어']]) {
    await page.locator('#language').selectOption(language!);
    await expect(page.locator('html')).toHaveAttribute('lang', language!);
    await expect(page.locator('label[for="language"]')).toHaveText(label!);
    expect(await page.locator('#stage-select option').count()).toBe(15);
  }
  await page.locator('#language').selectOption('de');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('#go')).toHaveText('Ein Paket aufladen');
  await page.locator('#settings').click(); await audit(page, 'german-settings');
  await page.locator('#resume').click();
  await page.locator('#garage-open').click(); await audit(page, 'german-garage');
  await page.screenshot({ path: 'artifacts/release-german-garage.png' });
});

test('SDK language wins over browser and user choice wins over SDK; unsupported languages use English', async ({ browser }) => {
  for (const sdkLanguage of ['fr-FR', 'ja-JP']) {
    const context = await browser.newContext({ locale: 'it-IT' });
    await context.addInitScript((language) => {
      window.PokiSDK = { init: async () => {}, getLanguage: () => language, gameLoadingFinished() {}, gameplayStart() {}, gameplayStop() {}, rewardedBreak: async () => false };
    }, sdkLanguage);
    const page = await context.newPage(); await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', sdkLanguage === 'fr-FR' ? 'fr' : 'en');
    await page.locator('#settings').click(); await page.locator('#language').selectOption('tr'); await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr'); await context.close();
  }
});

test('smartphone touch loading, rotation and pedals remain playable after UI polish', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-ES' });
  const page = await context.newPage(); await page.goto('/');
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(e.message));
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect.poll(async () => (await state(page)).ticks).toBeGreaterThan(60);
  const cargo = (await state(page)).cargo.at(-1)!;
  const from = await page.evaluate((p) => window.__OVERLOAD__.screenPoint(p.x, p.y), cargo);
  const client = await context.newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
  await expect.poll(async () => (await state(page)).grabbed).toBe(cargo.id);
  const target = await page.evaluate(() => window.__OVERLOAD__.screenPoint(4.2, 2.1));
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...target, id: 1 }] });
  await expect.poll(async () => (await state(page)).packing?.isValidDrop).toBe(true);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await state(page)).loaded).toBe(1);
  await page.locator('#go').tap();
  await expect(page.locator('#gas')).toBeVisible();
  const before = (await state(page)).truck.x;
  const pedal = await page.locator('#gas').boundingBox();
  expect(pedal!.height).toBeGreaterThanOrEqual(80);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pedal!.x + 40, y: pedal!.y + 30, id: 1 }] });
  await expect.poll(async () => (await state(page)).truck.x).toBeGreaterThan(before + 2);
  await page.waitForTimeout(1300); // Keep holding beyond the native long-press threshold.
  expect((await state(page)).controls.throttle).toBe(1);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  const menuSuppressed = await page.locator('#gas span').evaluate((label) =>
    !label.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
  expect(menuSuppressed).toBe(true);
  expect((await state(page)).controls.throttle).toBe(1);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await state(page)).controls.throttle).toBe(0);
  await page.locator('#gas').tap(); await page.locator('#gas').tap();
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  await audit(page, 'spanish-driving');
  await page.screenshot({ path: 'artifacts/release-mobile-driving.png' });
  await page.locator('#pause').tap(); await expect(page.locator('#paused')).toBeVisible();
  await page.locator('#restart').tap();
  await expect.poll(async () => (await state(page)).mode).toBe('loading');
  await expect(page.locator('#gas')).toBeHidden();
  expect(errors).toEqual([]); await context.close();
});

test('compact and tablet layouts retain visible controls and readable localized settings', async ({ browser }) => {
  for (const viewport of [{ width: 640, height: 360 }, { width: 844, height: 390 }, { width: 768, height: 1024 }]) {
    const context = await browser.newContext({ viewport, hasTouch: true, locale: 'de-DE' });
    const page = await context.newPage(); await page.goto('/');
    await audit(page, `dock-${viewport.width}`);
    await page.locator('#settings').tap(); await audit(page, `settings-${viewport.width}`);
    await page.screenshot({ path: `artifacts/release-settings-${viewport.width}.png` });
    const resume = await page.locator('#resume').boundingBox();
    expect(resume!.height).toBeGreaterThanOrEqual(48);
    await page.locator('#resume').tap(); await context.close();
  }
});
