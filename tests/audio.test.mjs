import test from 'node:test';
import assert from 'node:assert/strict';
import '../audio.js';
const sound = globalThis.CeremonySound;
test('üç tören efekti kesilmeden biten ve taşmayan ses üretir', () => {
  const lengths = new Set();
  for (const kind of ['reveal', 'place', 'finale']) {
    const cue = sound.createCue(kind, 44100); lengths.add(cue.samples.length);
    assert.ok(cue.duration > 1 && cue.duration < 4);
    assert.equal(cue.samples[0], 0); assert.ok(Math.abs(cue.samples.at(-1)) < .00001);
    let energy = 0, peak = 0;
    for (const sample of cue.samples) { assert.ok(Number.isFinite(sample)); peak = Math.max(peak, Math.abs(sample)); energy += sample * sample; }
    assert.ok(peak <= .721); assert.ok(peak > .15); assert.ok(energy / cue.samples.length > .0001);
  }
  assert.equal(lengths.size, 3);
});
test('yerel ses üretimi tekrarlanabilir; bilinmeyen efekt reddedilir', () => {
  assert.deepEqual(sound.createCue('reveal', 22050).samples, sound.createCue('reveal', 22050).samples);
  assert.throws(() => sound.createCue('unknown'), /Unknown/);
});
test('ses oynatıcı kullanıcı etkinleştirmeden ses başlatmaz', () => {
  const player = sound.createPlayer(); assert.equal(player.enabled, false);
  assert.doesNotThrow(() => player.play('reveal')); assert.doesNotThrow(() => player.stop());
});
