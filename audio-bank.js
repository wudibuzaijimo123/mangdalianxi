/* Pre-baked 44.1 kHz MP3 mechanical keyboard sound bank
   Uses AudioContext (latencyHint: 'interactive') + decodeAudioData + AudioBufferSourceNode
   for <5ms polyphonic zero-jitter playback, with pooled HTMLAudioElement fallback.
   Zero runtime audio synthesis (100% pre-baked MP3 assets). */

export const KEY_SOUNDS = [
  { id: 'mahjong', label: '麻将音' },
  { id: 'blue', label: '青轴脆响' },
  { id: 'brown', label: '茶轴轻敲' }
];

const AUDIO_FILES = {
  mahjong_0: { src: 'assets/audio/key_mahjong_0.mp3', vol: 0.90, trim: 0 },
  mahjong_1: { src: 'assets/audio/key_mahjong_1.mp3', vol: 0.90, trim: 0 },
  mahjong_2: { src: 'assets/audio/key_mahjong_2.mp3', vol: 0.90, trim: 0 },
  blue_0:    { src: 'assets/audio/key_blue_0.mp3',    vol: 0.82, trim: 0 },
  blue_1:    { src: 'assets/audio/key_blue_1.mp3',    vol: 0.82, trim: 0 },
  blue_2:    { src: 'assets/audio/key_blue_2.mp3',    vol: 0.82, trim: 0 },
  brown_0:   { src: 'assets/audio/key_brown_0.mp3',   vol: 0.86, trim: 0 },
  brown_1:   { src: 'assets/audio/key_brown_1.mp3',   vol: 0.86, trim: 0 },
  brown_2:   { src: 'assets/audio/key_brown_2.mp3',   vol: 0.86, trim: 0 },
  backspace: { src: 'assets/audio/key_backspace.mp3', vol: 0.86, trim: 0 },
  wordClear: { src: 'assets/audio/sfx_word_clear.mp3',  vol: 0.62, trim: 0 },
  roundClear:{ src: 'assets/audio/sfx_round_clear.mp3', vol: 0.74, trim: 0 },
  miss:      { src: 'assets/audio/sfx_miss.mp3',        vol: 0.48, trim: 0 }
};

function makeFallbackPool(src, size, volume) {
  var list = [];
  for (var i = 0; i < size; i++) {
    var a = new Audio(src);
    a.preload = 'auto';
    a.volume = volume;
    list.push(a);
  }
  return { list: list, idx: 0, volume: volume };
}

function playFallback(pool) {
  if (!pool || !pool.list.length) return;
  var a = pool.list[pool.idx];
  pool.idx = (pool.idx + 1) % pool.list.length;
  try {
    a.pause();
    a.currentTime = 0;
    a.volume = pool.volume;
    var p = a.play();
    if (p && typeof p.catch === 'function') p.catch(function () {});
  } catch (_) {}
}

export function createAudioBank() {
  var muted = false;
  var tickIdx = 0;
  var audioCtx = null;
  var buffers = {};
  var rawBytes = {};
  var decodingStarted = false;
  var fallbackPools = {};

  var keys = Object.keys(AUDIO_FILES);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    fallbackPools[k] = makeFallbackPool(AUDIO_FILES[k].src, 3, AUDIO_FILES[k].vol);
  }

  /* Prefetch raw MP3 bytes immediately so decoding happens in <5ms on unlock */
  if (typeof fetch === 'function') {
    keys.forEach(function (k) {
      fetch(AUDIO_FILES[k].src)
        .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .then(function (buf) {
          if (!buf) return;
          rawBytes[k] = buf;
          if (audioCtx) decodeOne(k, buf);
        })
        .catch(function () {});
    });
  }

  function decodeOne(k, arrayBuf) {
    if (!audioCtx || !arrayBuf || buffers[k]) return;
    try {
      var copy = arrayBuf.slice(0);
      audioCtx.decodeAudioData(copy, function (decoded) {
        buffers[k] = decoded;
      }, function () {});
    } catch (_) {}
  }

  function ensureContext() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx({ latencyHint: 'interactive' });
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(function () {});
      }
      /* iOS Safari silent 1-sample unlock so the very first thumb tap plays audio cleanly */
      try {
        var silent = audioCtx.createBuffer(1, 1, 22050);
        var ssrc = audioCtx.createBufferSource();
        ssrc.buffer = silent;
        ssrc.connect(audioCtx.destination);
        ssrc.start(0);
      } catch (_) {}
      if (!decodingStarted) {
        decodingStarted = true;
        var loadedKeys = Object.keys(rawBytes);
        for (var i = 0; i < loadedKeys.length; i++) {
          decodeOne(loadedKeys[i], rawBytes[loadedKeys[i]]);
        }
      }
    } catch (_) {
      audioCtx = null;
    }
    return audioCtx;
  }

  function trigger(id) {
    if (muted) return;
    var cfg = AUDIO_FILES[id];
    if (!cfg) return;
    var ctx = ensureContext();
    var buf = buffers[id];
    if (ctx && buf) {
      try {
        var src = ctx.createBufferSource();
        src.buffer = buf;
        var gain = ctx.createGain();
        gain.gain.value = cfg.vol;
        src.connect(gain);
        gain.connect(ctx.destination);
        var offset = Math.min(cfg.trim || 0, Math.max(0, buf.duration - 0.02));
        src.start(0, offset);
        return;
      } catch (_) {}
    }
    playFallback(fallbackPools[id]);
  }

  /* Eagerly initialize AudioContext on desktop if allowed */
  ensureContext();

  return {
    get muted() { return muted; },
    get baseLatencyMs() {
      return audioCtx && typeof audioCtx.baseLatency === 'number'
        ? Number((audioCtx.baseLatency * 1000).toFixed(2))
        : -1;
    },
    get decodedCount() { return Object.keys(buffers).length; },
    setMuted: function (m) { muted = !!m; },
    unlock: function () { ensureContext(); },
    playKey: function (soundId) {
      var prefix = soundId === 'blue' ? 'blue' : soundId === 'brown' ? 'brown' : 'mahjong';
      tickIdx = (tickIdx + 1) % 3;
      trigger(prefix + '_' + tickIdx);
    },
    playBackspace: function () { trigger('backspace'); },
    playWordClear: function () { trigger('wordClear'); },
    playRoundClear: function () { trigger('roundClear'); },
    playMiss: function () { trigger('miss'); }
  };
}
