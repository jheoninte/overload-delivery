import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Vec2 } from 'planck';
import { Sandbox } from '../src/game/physics/sandbox';
import { SoundEngine } from '../src/game/audio/sfx';
import { GameAudio } from '../src/game/audio/gameAudio';
import { STAGES } from '../src/game/levels/stages';

test('ad completion cannot override user mute or a hidden tab', () => {
  const sound = new SoundEngine();
  sound.setUserMuted(true); sound.setMuted(true); sound.setMuted(false);
  assert.equal(sound.muted, true); assert.equal(sound.enabled, false);
  sound.setHidden(true); sound.setUserMuted(false); sound.setMuted(false);
  assert.equal(sound.muted, true); assert.equal(sound.enabled, true);
  sound.setHidden(false); assert.equal(sound.muted, false);
});

test('audio contact observers preserve physics and reject steady resting contacts', () => {
  function run(withAudio: boolean) {
    const game = new Sandbox(), sound = new SoundEngine();
    const events: string[] = [];
    sound.playImpact = (material) => { events.push(material); return true; };
    const audio = new GameAudio(sound);
    const step = (n: number) => { for (let i = 0; i < n; i++) { if (withAudio) audio.bind(game); game.step(); if (withAudio) audio.update(game, false, 0); } };
    step(180); events.length = 0;
    const box = game.cargo[0]!;
    box.body.setTransform(Vec2(4.5, 6), 0); box.body.setLinearVelocity(Vec2());
    step(150); const afterImpact = events.length;
    step(300);
    if (withAudio) { assert.ok(afterImpact > 0); assert.equal(events.length, afterImpact, 'resting weight must not produce repeated impacts'); }
    return game.snapshot();
  }
  assert.deepEqual(run(true), run(false), 'audio must not alter body state, fixed steps or gameplay RNG');
});
test('real glass break sounds once, rewind clears the broken marker and permits a new break', () => {
  const game = new Sandbox(STAGES[3]!), sound = new SoundEngine(), audio = new GameAudio(sound);
  let shatters = 0; sound.playGlassShatter = () => { shatters++; return true; };
  audio.bind(game);
  for (let i = 0; i < 180; i++) { game.step(); audio.update(game, false, 0); }
  const snap = game.captureWorld(), glass = game.cargo.find((cargo) => cargo.type === 'glass')!;
  const drop = () => { glass.body.setTransform(Vec2(10, 10), 0); for (let i = 0; i < 180; i++) { game.step(); audio.update(game, false, 0); } };
  drop(); assert.equal(shatters, 1);
  game.restoreWorld(snap); game.mode = 'rewinding'; audio.update(game, false, 0);
  game.mode = 'loading'; drop(); assert.equal(shatters, 2);
});
