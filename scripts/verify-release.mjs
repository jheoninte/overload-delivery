import { chromium } from '@playwright/test';
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
const url = process.argv[2] ?? 'http://127.0.0.1:5189';
const browser = await chromium.launch({ headless: true });
const reports = [];
try {
  for (const [language, locale] of [['en','en-US'], ['fr','fr-FR'], ['it','it-IT'], ['de','de-DE'], ['es','es-ES'], ['tr','tr-TR'], ['ko','ko-KR']]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale, isMobile: true, hasTouch: true });
    const page = await context.newPage(), errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (new URL(r.url()).origin !== new URL(url).origin && !r.url().startsWith('data:')) external.push(r.url()); });
    await page.goto(`${url}/?debug=1`);
    await page.waitForTimeout(700);
    const result = await page.evaluate(() => ({ language: document.documentElement.lang, debugHidden: document.querySelector('#tuning-panel').hidden,
      probeAbsent: !('__OVERLOAD__' in window), overflow: document.documentElement.scrollWidth > innerWidth,
      go: document.querySelector('#go').innerText, renderer: !!document.querySelector('canvas').getContext('webgl2') }));
    if (!await page.locator('#paused').isVisible()) await page.locator('#settings').tap();
    await page.locator('#language').selectOption(language === 'en' ? 'fr' : 'en');
    await page.reload();
    result.savedLanguage = await page.locator('html').getAttribute('lang');
    const ok = result.language === language && result.debugHidden && result.probeAbsent && !result.overflow && result.renderer && errors.length === 0 && external.length === 0
      && result.savedLanguage === (language === 'en' ? 'fr' : 'en');
    reports.push({ language, ...result, errors, external, ok });
    await context.close();
  }
  const files = await readdir('dist', { recursive: true });
  let bytes = 0;
  for (const file of files) { const s = await stat(path.join('dist', file)); if (s.isFile()) bytes += s.size; }
  const report = { url, bytes, below5MB: bytes < 5_000_000, checks: reports };
  await writeFile('artifacts/release-production.json', JSON.stringify(report, null, 2));
  if (!report.below5MB || reports.some(r => !r.ok)) throw new Error(JSON.stringify(report));
  console.log(`PASS: ${reports.length} languages, production debug/probe absent, saved preferences, WebGL2, no external requests or errors; ${bytes} bytes.`);
} finally { await browser.close(); }
