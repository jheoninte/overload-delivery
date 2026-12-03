import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import type { SoundEngine } from '../../src/game/audio/sfx';

test('real Web Audio renders distinct materials, RPM, rising chimes and bounded unclipped output', async ({ page }) => {
  await page.goto('/?debug=1&lang=ko');
  const result = await page.evaluate(async () => {
    const path = '/src/game/audio/sfx.ts';
    const { SoundEngine: Synth } = await import(path) as { SoundEngine: typeof SoundEngine };
    async function render(kind: string, duration = .7) {
      const rate = 24000, offline = new OfflineAudioContext(1, Math.round(rate * duration), rate);
      let now = 0;
      const context = new Proxy(offline, { get(target, key) {
        if (key === 'state') return 'running';
        if (key === 'currentTime') return now;
        if (key === 'resume' || key === 'close') return async () => {};
        const value = Reflect.get(target, key, target); return typeof value === 'function' ? value.bind(target) : value;
      } }) as unknown as AudioContext;
      const sound = new Synth(() => context); await sound.unlock();
      let throttled = false;
      if (['box', 'safe', 'glass', 'barrel', 'appliance'].includes(kind)) {
        sound.playImpact(kind as 'box', 8); throttled = !sound.playImpact(kind as 'box', 8);
      } else if (kind === 'weak' || kind === 'strong') sound.playImpact('box', kind === 'weak' ? 2 : 12);
      else if (kind === 'shatter') sound.playGlassShatter();
      else if (kind === 'low' || kind === 'high') sound.updateEngine(kind === 'low' ? 0 : 1, kind === 'low' ? 0 : 1, true);
      else if (kind === 'note0' || kind === 'note7') sound.playComboChime(kind === 'note0' ? 0 : 7);
      else if (kind === 'poly') for (let i = 0; i < 100; i++) sound.playComboChime(i);
      else if (kind === 'muted') { sound.setMuted(true); sound.updateEngine(1, 1, true); sound.playGlassShatter(); sound.playDeliveryCombo(8); }
      else if (kind === 'cancelled') { sound.playDeliveryCombo(8); sound.setMuted(true); sound.setMuted(false); }
      else if (kind === 'demo') {
        sound.updateEngine(0, 0, true); now = .6; sound.updateEngine(.5, .5, true); now = 1.1; sound.updateEngine(1, 1, true); now = 1.8; sound.updateEngine(0, 0, false);
        for (const [i, material] of (['box', 'safe', 'glass', 'barrel', 'appliance'] as const).entries()) { now = 2.3 + i * .7; sound.playImpact(material, 9); }
        now = 5.8; sound.playGlassShatter(); now = 6.5; sound.playDeliveryCombo(8); now = 8; sound.playRewindWhoosh();
      }
      const rendered = await offline.startRendering(); await new Promise((resolve) => setTimeout(resolve, 0));
      const data = rendered.getChannelData(0), start = Math.floor(rate * .025), end = Math.floor(rate * (kind === 'low' || kind === 'high' ? .65 : .3));
      let square = 0, peak = 0, crossings = 0;
      for (let i = 0; i < data.length; i++) {
        if (!Number.isFinite(data[i]!)) throw new Error('Nonfinite audio sample');
        peak = Math.max(peak, Math.abs(data[i]!));
        if (i >= start && i < end) { square += data[i]! ** 2; if (data[i - 1]! * data[i]! < 0) crossings++; }
      }
      const snapshot = sound.snapshot();
      const pcm = kind === 'demo' ? Array.from(data, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767)) : [];
      sound.dispose();
      return { rms: Math.sqrt(square / (end - start)), peak, crossingHz: crossings * rate / (2 * (end - start)), throttled, snapshot, pcm };
    }
    const cases: Record<string, Awaited<ReturnType<typeof render>>> = {};
    for (const kind of ['box', 'safe', 'glass', 'barrel', 'appliance', 'weak', 'strong', 'shatter', 'low', 'high', 'note0', 'note7', 'poly', 'muted', 'cancelled']) cases[kind] = await render(kind);
    const demo = await render('demo', 9);
    return { cases, demo };
  });
  for (const [name, clip] of Object.entries(result.cases)) {
    expect(clip.peak, name).toBeLessThan(.95);
    expect(clip.snapshot.maxVoices, name).toBeLessThanOrEqual(24);
    expect(clip.snapshot.voices, name).toBe(0);
    if (!['muted', 'cancelled'].includes(name)) expect(clip.rms, name).toBeGreaterThan(.0005);
  }
  expect(result.cases.muted!.peak).toBe(0); expect(result.cases.cancelled!.peak).toBe(0);
  expect(result.cases.box!.throttled).toBe(true);
  expect(result.cases.glass!.crossingHz).toBeGreaterThan(result.cases.box!.crossingHz * 3);
  expect(result.cases.strong!.rms).toBeGreaterThan(result.cases.weak!.rms * 2);
  expect(result.cases.high!.crossingHz).toBeGreaterThan(result.cases.low!.crossingHz * 1.8);
  expect(result.cases.note7!.crossingHz).toBeGreaterThan(result.cases.note0!.crossingHz * 2);
  expect(result.demo.snapshot.played).toEqual({ impact: 5, shatter: 1, combo: 8, rewind: 1 });
  const samples = result.demo.pcm, wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, i) => wav.writeInt16LE(sample, 44 + i * 2));
  await mkdir('artifacts', { recursive: true }); await writeFile('artifacts/sound-demo.wav', wav);
  result.demo.pcm = []; await writeFile('artifacts/audio-validation.json', JSON.stringify(result, null, 2));
});

test('sound unlocks on keyboard or touch, mute preference survives reload and API failure stays playable', async ({ page, browser }) => {
  await page.goto('/?debug=1&lang=ko');
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('locked');
  await page.keyboard.press('Shift');
  await expect.poll(async () => (await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('running');
  if (!await page.locator('#paused').isVisible()) await page.locator('#settings').click();
  await page.locator('#sound-toggle').click(); await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.muted).toBe(true);
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('locked');
  if (!await page.locator('#paused').isVisible()) await page.locator('#settings').click();
  await page.locator('#sound-toggle').click();
  await expect.poll(async () => (await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('running');
  for (let i = 0; i < 4; i++) { if (!await page.locator('#paused').isVisible()) await page.locator('#settings').click();
  await page.locator('#restart').click(); }
  expect((await page.evaluate(() => window.__OVERLOAD__.snapshot())).audio.voices).toBe(0);
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const touch = await context.newPage(); await touch.goto('/?debug=1&lang=ko'); await touch.locator('#garage-open').tap();
  await expect.poll(async () => (await touch.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('running');
  await context.close();
  const denied = await browser.newContext(); await denied.addInitScript(() => { Object.defineProperty(window, 'AudioContext', { value: class { constructor() { throw new Error('device denied'); } } }); });
  const silent = await denied.newPage(), errors: string[] = []; silent.on('pageerror', (error) => errors.push(error.message));
  await silent.goto('/?debug=1&lang=ko'); await silent.locator('#garage-open').click(); await expect(silent.locator('#garage')).toBeVisible();
  expect((await silent.evaluate(() => window.__OVERLOAD__.snapshot())).audio.context).toBe('unavailable'); expect(errors).toEqual([]); await denied.close();
});

test('interrupted contexts resume on another input and closed contexts rebuild once', async ({ page }) => {
  await page.goto('/?debug=1&lang=ko');
  const result = await page.evaluate(async () => {
    const path = '/src/game/audio/sfx.ts';
    const { SoundEngine: Synth } = await import(path) as { SoundEngine: typeof SoundEngine };
    let state = 'interrupted', contexts = 0, resumes = 0;
    const sound = new Synth(() => {
      contexts++; state = 'interrupted';
      const offline = new OfflineAudioContext(1, 24000, 24000);
      return new Proxy(offline, { get(target, key) {
        if (key === 'state') return state;
        if (key === 'resume') return async () => { resumes++; state = 'running'; };
        if (key === 'close') return async () => { state = 'closed'; };
        const value = Reflect.get(target, key, target); return typeof value === 'function' ? value.bind(target) : value;
      } }) as unknown as AudioContext;
    });
    await sound.unlock(); state = 'interrupted'; await sound.unlock();
    const reused = { contexts, resumes, state: sound.snapshot().context };
    state = 'closed'; await sound.unlock(); const rebuilt = { contexts, resumes, state: sound.snapshot().context };
    sound.dispose(); return { reused, rebuilt };
  });
  expect(result.reused).toEqual({ contexts: 1, resumes: 2, state: 'running' });
  expect(result.rebuilt).toEqual({ contexts: 2, resumes: 3, state: 'running' });
});
