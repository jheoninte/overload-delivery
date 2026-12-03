import { test, expect } from '@playwright/test';

test('packaged production game uses local assets, ignores Poki and preserves preferences', async ({ page }) => {
  const errors: string[] = [], external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => { if (!request.url().startsWith('http://127.0.0.1:5190') && !request.url().startsWith('data:')) external.push(request.url()); });
  await page.addInitScript(() => {
    const fail = () => { throw new Error('iOS package called web SDK'); };
    window.PokiSDK = { init: async () => fail(), getLanguage: fail, gameLoadingFinished: fail, gameplayStart: fail, gameplayStop: fail, rewardedBreak: async () => fail() };
  });
  await page.goto('/?debug=1');
  await expect(page.locator('#go')).toHaveText('Load a parcel');
  expect(await page.evaluate(() => '__OVERLOAD__' in window)).toBe(false);
  await expect(page.locator('#tuning-panel')).toBeHidden();
  expect(await page.evaluate(() => !!document.querySelector('canvas')!.getContext('webgl2'))).toBe(true);
  await page.locator('#settings').tap();
  await expect(page.locator('#app-privacy')).toHaveAttribute('href', 'https://www.comino.app/girl-privacy');
  await expect(page.locator('a[href="mailto:cs@comino.app"]')).toBeVisible();
  await page.locator('#language').selectOption('ko');
  await page.locator('#sound-toggle').tap();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  expect(await page.evaluate(() => localStorage.getItem('overload-delivery.sound.v1'))).toBe('muted');
  await page.screenshot({ path: 'artifacts/ios-package-portrait.png' });
  await page.setViewportSize({ width: 844, height: 390 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: 'artifacts/ios-package-landscape.png' });
  await page.locator('#settings').tap();
  for (const viewport of [{ width: 844, height: 390 }, { width: 375, height: 667 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.locator('#language').selectOption('de');
    await page.locator('#app-privacy').scrollIntoViewIfNeeded();
    for (const link of await page.locator('.app-links a').all()) {
      const bounds = await link.boundingBox();
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    }
    await page.screenshot({ path: `artifacts/ios-settings-${viewport.width}.png` });
  }
  // The already-loaded game remains interactive without a network connection.
  await page.context().setOffline(true);
  await expect(page.locator('#paused')).toBeVisible();
  await page.locator('#resume').tap(); await expect(page.locator('#paused')).toBeHidden();
  expect(errors).toEqual([]); expect(external).toEqual([]);
});
