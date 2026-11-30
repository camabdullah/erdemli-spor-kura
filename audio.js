(function (root) {
  'use strict';
  // Original cues, synthesized locally. No recordings or external downloads.
  function createCue(kind, sampleRate = 44100) {
    if (!['reveal', 'place', 'finale'].includes(kind)) throw new Error('Unknown ceremony cue.');
    const duration = { reveal: 1.9, place: 1.65, finale: 3.1 }[kind];
    const dry = new Float32Array(Math.ceil(duration * sampleRate));
    let seed = 134775813;
    const noise = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2147483648 - 1; };
    function layer(start, length, fn) {
      const first = Math.round(start * sampleRate), count = Math.round(length * sampleRate);
      for (let i = 0; i < count && first + i < dry.length; i++) {
        const t = i / sampleRate, end = Math.min(1, (length - t) / .09);
        dry[first + i] += fn(t, i, length) * end;
      }
    }
    function brass(freq, start, length, gain = .1) {
      layer(start, length, t => {
        const attack = 1 - Math.exp(-t * 24), decay = Math.exp(-t * 2.9);
        const phase = 2 * Math.PI * freq * t;
        return gain * attack * decay * (Math.sin(phase) + .28 * Math.sin(phase * 2.002) + .12 * Math.sin(phase * 3.004) + .08 * Math.sin(phase * .998));
      });
    }
    function chime(freq, start, gain = .08) {
      layer(start, .9, t => gain * (1 - Math.exp(-t * 190)) * Math.exp(-t * 6) * (Math.sin(2 * Math.PI * freq * t) + .25 * Math.sin(2 * Math.PI * freq * 2.76 * t)));
    }
    function impact(start, gain = .23) {
      layer(start, .65, t => gain * (1 - Math.exp(-t * 280)) * Math.exp(-t * 9) * Math.sin(2 * Math.PI * (46 * t + 3 * (1 - Math.exp(-t * 22)))));
    }
    if (kind === 'reveal') {
      let low = 0;
      layer(0, .66, (t, i, length) => {
        low += .15 * (noise() - low);
        return low * Math.pow(Math.sin(Math.PI * t / length), 1.5) * .28 + .025 * Math.sin(2 * Math.PI * (180 * t + 280 * t * t)) * Math.sin(Math.PI * t / length);
      });
      impact(.48, .28);
      [146.83, 220, 293.66, 349.23].forEach((f, i) => brass(f, .46 + i * .035, .98, .095));
      chime(880, .67, .055); chime(1174.66, .8, .04);
    } else if (kind === 'place') {
      impact(.015, .19);
      [293.66, 369.99, 440, 587.33].forEach((f, i) => { brass(f, .025 + i * .075, .78, .1); chime(f * 2, .06 + i * .075, .045); });
    } else {
      impact(.04, .24);
      [293.66, 369.99, 440].forEach(f => brass(f, .05, .75, .085));
      [392, 493.88, 587.33].forEach(f => brass(f, .46, .75, .08));
      [440, 554.37, 659.25].forEach(f => brass(f, .87, .75, .08));
      impact(1.3, .3);
      [146.83, 293.66, 369.99, 440, 587.33].forEach(f => brass(f, 1.3, 1.25, .09));
      [1174.66, 1479.98, 1760].forEach((f, i) => chime(f, 1.4 + i * .08, .045));
    }
    const samples = Float32Array.from(dry);
    [[.073, .2], [.139, .13], [.233, .08], [.379, .045]].forEach(([seconds, gain]) => {
      const offset = Math.round(seconds * sampleRate);
      for (let i = offset; i < samples.length; i++) samples[i] += dry[i - offset] * gain;
    });
    let peak = .001;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const level = .72 / Math.max(peak, .72);
    for (let i = 0; i < samples.length; i++) {
      const fadeIn = Math.min(1, i / (sampleRate * .008));
      const fadeOut = Math.min(1, (samples.length - 1 - i) / (sampleRate * .16));
      samples[i] *= level * fadeIn * fadeOut;
    }
    return { samples, sampleRate, duration: samples.length / sampleRate };
  }
  function createPlayer() {
    let context = null, master = null, ready = false;
    const buffers = new Map(), active = new Set();
    function stop() {
      if (!context) return;
      for (const item of active) {
        item.gain.gain.cancelScheduledValues(context.currentTime);
        item.gain.gain.setTargetAtTime(0, context.currentTime, .015);
        try { item.source.stop(context.currentTime + .08); } catch { /* already stopped */ }
      }
      active.clear();
    }
    return {
      get enabled() { return ready; },
      async enable() {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (!Audio) throw new Error('Web Audio desteklenmiyor.');
        if (!context) {
          context = new Audio(); master = context.createGain(); master.gain.value = .7;
          const compressor = context.createDynamicsCompressor();
          compressor.threshold.value = -16; compressor.knee.value = 12; compressor.ratio.value = 3; compressor.attack.value = .006; compressor.release.value = .18;
          master.connect(compressor); compressor.connect(context.destination);
          for (const kind of ['reveal', 'place', 'finale']) {
            const cue = createCue(kind, context.sampleRate);
            const buffer = context.createBuffer(1, cue.samples.length, cue.sampleRate); buffer.copyToChannel(cue.samples, 0); buffers.set(kind, buffer);
          }
        }
        await context.resume(); ready = true;
      },
      play(kind) {
        if (!ready || context.state !== 'running' || !buffers.has(kind)) return;
        stop();
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffers.get(kind); source.connect(gain); gain.connect(master);
        const item = { source, gain }; active.add(item);
        source.onended = () => { source.disconnect(); gain.disconnect(); active.delete(item); };
        source.start();
      },
      stop
    };
  }
  root.CeremonySound = Object.freeze({ createCue, createPlayer });
})(globalThis);
