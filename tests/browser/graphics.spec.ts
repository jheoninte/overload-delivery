import { test, expect } from '@playwright/test';
import type { Renderer } from '../../src/game/render/renderer';
import type { Sandbox } from '../../src/game/physics/sandbox';

test('all cargo stays colored and quality reduction removes stale shadow shaders', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('has been removed')) errors.push(message.text());
  });
  await page.goto('/?lang=ko');
  await page.locator('#pause').click();
  const result = await page.evaluate(async () => {
    const rendererUrl = '/src/game/render/renderer.ts', sandboxUrl = '/src/game/physics/sandbox.ts';
    const stageUrl = '/src/game/levels/stages.ts';
    const { Renderer: GameRenderer } = await import(rendererUrl);
    const { Sandbox: GameSandbox } = await import(sandboxUrl);
    const { STAGES } = await import(stageUrl);
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:10000';
    document.body.append(canvas);
    const renderer: Renderer = new GameRenderer(canvas);
    renderer.resize();
    const game: Sandbox = new GameSandbox({ ...STAGES[0], cargoPool: ['box', 'safe', 'glass', 'appliance', 'barrel'] });
    for (let i = 0; i < 180; i++) game.step();
    // Separate the five material silhouettes for an unobstructed pixel probe.
    game.cargo.forEach((cargo, i) => cargo.body.setTransform({ x: -2.5 + i * 1.8, y: 3.6 }, 0));
    game.previous.clear();
    renderer.update(game, 0, 0);
    const scratch = document.createElement('canvas');
    scratch.width = canvas.width; scratch.height = canvas.height;
    const ctx = scratch.getContext('2d')!;
    const capture = () => {
      renderer.invalidate(); renderer.draw(game, 1);
      ctx.drawImage(canvas, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const brightness = (pixels: Uint8ClampedArray) => game.cargo.map((cargo) => {
      const point = renderer.camera.toScreen(cargo.body.getPosition().x - cargo.width * .25, 3.6 + cargo.height * .2);
      let sum = 0;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const offset = ((Math.round(point.y) + y) * canvas.width + Math.round(point.x) + x) * 4;
        sum += (pixels[offset]! + pixels[offset + 1]! + pixels[offset + 2]!) / 3;
      }
      return { type: cargo.type, brightness: sum / 49 };
    });
    const high = capture(), highSamples = brightness(high), shadowsBefore = renderer.snapshot().shadows;
    for (let i = 0; i < 50; i++) renderer.update(game, .05, 0);
    const low = capture(), lowSamples = brightness(low);
    let changedPixels = 0;
    for (let i = 0; i < high.length; i += 4) {
      if (Math.abs(high[i]! - low[i]!) + Math.abs(high[i + 1]! - low[i + 1]!) + Math.abs(high[i + 2]! - low[i + 2]!) > 12) changedPixels++;
    }
    // Rebuild in low quality, then exercise transparency on an unobstructed bed.
    game.reset();
    for (let i = 0; i < 180; i++) game.step();
    renderer.update(game, 0, 0);
    game.packer.pick(game.cargo.at(-1)!); game.drag({ x: 4.2, y: 3.4 });
    capture(); game.release();
    for (let i = 0; i < 120; i++) game.step();
    capture();
    return { highSamples, lowSamples, shadowsBefore, shadowsAfter: renderer.snapshot().shadows, changedPixels, loaded: game.loadedCargo().length };
  });
  expect(result.shadowsBefore).toBe(true);
  expect(result.shadowsAfter).toBe(false);
  expect(result.changedPixels).toBeGreaterThan(500);
  for (const sample of [...result.highSamples, ...result.lowSamples]) expect(sample.brightness, sample.type).toBeGreaterThan(40);
  expect(result.loaded).toBe(1);
  await page.screenshot({ path: 'artifacts/graphics-low-quality-verified.png' });
  expect(errors).toEqual([]);
});
