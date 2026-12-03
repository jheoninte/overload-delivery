import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

// Reuse the existing in-game brand glyph and palette; no external art or font assets.
const html = await readFile('index.html', 'utf8');
const mark = html.match(/<svg class="brand-mark"[^>]*>(.*?)<\/svg>/s)?.[1];
if (!mark) throw new Error('Existing brand mark missing');
const root = 'ios/App/App/Assets.xcassets';
const browser = await chromium.launch({ headless: true });
try {
  for (const [size, glyph, destination] of [
    [1024, 720, `${root}/AppIcon.appiconset/AppIcon-512@2x.png`],
    [2732, 420, `${root}/Splash.imageset/splash-2732x2732.png`],
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<style>body{margin:0;background:#243f36;display:grid;place-items:center;height:100vh}svg{width:${glyph}px;height:${glyph}px;fill:#ff6344;stroke:#142f26;stroke-width:1.2;stroke-linejoin:round}.brand-window{fill:#c8eee5}.brand-box{fill:#ffc94d}circle{fill:#26201d}</style><svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${mark}</svg>`);
    const png = await page.screenshot({ type: 'png', omitBackground: false });
    // Chromium emits opaque RGB PNGs; fail rather than silently shipping an alpha icon.
    if (png[25] !== 2) throw new Error('Expected opaque RGB PNG');
    await writeFile(destination, png);
    if (size === 2732) for (const suffix of ['-1', '-2']) await writeFile(`${root}/Splash.imageset/splash-2732x2732${suffix}.png`, png);
    await page.close();
  }
} finally { await browser.close(); }
