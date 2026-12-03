import { test, expect } from '@playwright/test';
import { SAVE_KEY } from '../../src/game/state/progress';
import { DEFAULT_UPGRADES } from '../../src/game/state/upgrades';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

declare global { interface Window { __ECON_AD__: { resolve?: (value: boolean) => void; reject?: () => void; calls: number } } }
async function audit(page: import('@playwright/test').Page, name: string) {
  await page.locator('#garage').evaluate(async (dialog) => { await Promise.all(dialog.getAnimations().map((animation) => animation.finished.catch(() => {}))); });
  const source = await readFile('.agents/skills/oil-ui/scripts/shoot.mjs', 'utf8');
  const lint = source.slice(source.indexOf('function lintPage() {'), source.indexOf('\nasync function lint()'));
  const result = await page.evaluate('(' + lint + ')()');
  const counters = await page.evaluate(() => ['.garage-wallet strong', '.delivery-receipt p', '.delivery-receipt strong', '#double-reward'].map((selector, i) => {
    const element = document.querySelector<HTMLElement>(selector)!, r = element.getBoundingClientRect();
    return { number: i + 1, selector, text: element.innerText, x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  await mkdir('.oil-ui/economy-audit', { recursive: true }); await writeFile(`.oil-ui/economy-audit/${name}.json`, JSON.stringify({ viewport: page.viewportSize(), lint: result, counters }, null, 2));
  expect(result).toEqual([]);
}

test('receipt bonus handles denied/error/success ads and survives reload without double credit', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(({ key, levels }) => {
    // Explicit saved-receipt fixture, not an injected game win or a live ad.
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 1, coins: 7488, levels, cleared: [12], serial: 1, active: null,
      lastReceipt: { id: 1, stage: 12, baseReward: 240, items: ['glass','glass','glass','glass','glass','box','box'], coins: 7488, replay: false, doubled: false } }));
    const harness = window.__ECON_AD__ = { calls: 0 } as Window['__ECON_AD__'];
    window.PokiSDK = { init: async () => {}, gameLoadingFinished() {}, gameplayStart() {}, gameplayStop() {},
      rewardedBreak: () => { harness.calls++; return new Promise<boolean>((resolve, reject) => { harness.resolve = resolve; harness.reject = () => reject(new Error('fixture')); }); } };
  }, { key: SAVE_KEY, levels: DEFAULT_UPGRADES });
  await page.goto('/?debug=1&lang=ko'); await page.locator('#garage-open').click();
  await expect(page.locator('#double-reward')).toContainText('광고 보고 코인 2배');
  await expect(page.locator('#double-reward')).toHaveClass(/reward-highlight/);
  await page.screenshot({ path: 'artifacts/economy-receipt-desktop.png' }); await audit(page, 'desktop');
  await page.locator('#double-reward').click();
  await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().sdk.adPending)).toBe(true);
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.muted).toBe(true);
  await expect(page.locator('#garage')).not.toBeVisible();
  const ticks = (await page.evaluate(() => window.__OVERLOAD__.snapshot())).ticks; await page.waitForTimeout(200);
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).ticks).toBe(ticks);
  await page.screenshot({ path: 'artifacts/economy-ad-wait.png' });
  await page.evaluate(() => window.__ECON_AD__.resolve!(false));
  await expect(page.locator('.reward-status')).toContainText('확인되지'); await expect(page.locator('.garage-wallet strong')).toHaveText('7,488');
  await page.screenshot({ path: 'artifacts/economy-ad-denied.png' });
  await page.locator('#double-reward').click(); await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().sdk.adPending)).toBe(true);
  await page.evaluate(() => window.__ECON_AD__.reject!()); await expect(page.locator('#double-reward')).toBeEnabled();
  await page.locator('#double-reward').click(); await expect.poll(() => page.evaluate(() => window.__OVERLOAD__.snapshot().sdk.adPending)).toBe(true);
  await page.evaluate(() => window.__ECON_AD__.resolve!(true));
  await expect(page.locator('.garage-wallet strong')).toHaveText('14,976'); await expect(page.locator('#double-reward')).toBeDisabled();
  await expect(page.locator('.delivery-receipt strong')).toHaveText('+14,976 코인');
  await page.locator('#double-reward').dispatchEvent('click');
  expect(await page.evaluate(() => window.__ECON_AD__.calls)).toBe(3);
  await page.screenshot({ path: 'artifacts/economy-doubled.png' });
  await page.reload(); await expect(page.locator('#coins')).toHaveText('14,976'); await page.locator('#garage-open').click();
  await expect(page.locator('#double-reward')).toBeDisabled();
  await page.locator('[data-upgrade="engine"]').click();
  await expect(page.locator('.upgrade-engine .upgrade-shortfall')).toHaveText('장착 완료! 화물을 다시 적재하세요.');
  await page.keyboard.press('Escape'); await page.locator('#stage-select').selectOption('12');
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).progress.active!.replay).toBe(true);
  expect(errors).toEqual([]);
});

test('mobile saved results offer explicitly free local practice and retain one-time reward state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(({ key, levels }) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, coins: 204, levels, cleared: [1], serial: 1, active: null,
      lastReceipt: { id: 1, stage: 1, baseReward: 30, items: ['box','box','box','box'], coins: 204, replay: false, doubled: false } }));
  }, { key: SAVE_KEY, levels: DEFAULT_UPGRADES });
  await page.goto('/?debug=1&lang=ko'); await page.locator('#garage-open').click();
  await expect(page.locator('#double-reward')).toContainText('광고 없음'); await audit(page, 'mobile');
  await page.screenshot({ path: 'artifacts/economy-receipt-mobile.png' });
  await page.setViewportSize({ width: 640, height: 360 }); await audit(page, 'landscape');
  await page.screenshot({ path: 'artifacts/economy-receipt-landscape.png' });
  await page.locator('#double-reward').click(); await expect(page.locator('.garage-wallet strong')).toHaveText('408');
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).progress.lastReceipt!.doubleSource).toBe('practice');
  await expect(page.locator('#double-reward')).toBeDisabled();
});
