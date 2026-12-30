/* Pre-baked 44.1 kHz MP3 mechanical keyboard sound bank
   iOS Safari / WeChat WKWebView hardened:
   1. Sets navigator.audioSession.type = 'playback' (iOS 17+) so key sounds play even in Silent Mode.
   2. Lazily creates & resumes AudioContext strictly inside user gesture (touchstart/touchend/pointerdown).
   3. Unlocks iOS Media audio channel via silent HTMLAudioElement kick on first gesture.
   4. Only routes through Web Audio when ctx.state === 'running' AND decoded buffer is ready;
      otherwise immediately falls back to preloaded <audio> pool so zero taps are ever silent! */

export const KEY_SOUNDS = [
  { id: 'mahjong', label: '麻将音' },
  { id: 'blue', label: '青轴脆响' },
  { id: 'brown', label: '茶轴轻敲' }
];

const AUDIO_FILES = {
  mahjong_0: { src: 'assets/audio/key_mahjong_0.mp3', vol: 1.0 },
  mahjong_1: { src: 'assets/audio/key_mahjong_1.mp3', vol: 1.0 },
  mahjong_2: { src: 'assets/audio/key_mahjong_2.mp3', vol: 1.0 },
  blue_0:    { src: 'assets/audio/key_blue_0.mp3',    vol: 0.95 },
  blue_1:    { src: 'assets/audio/key_blue_1.mp3',    vol: 0.95 },
  blue_2:    { src: 'assets/audio/key_blue_2.mp3',    vol: 0.95 },
  brown_0:   { src: 'assets/audio/key_brown_0.mp3',   vol: 1.0 },
  brown_1:   { src: 'assets/audio/key_brown_1.mp3',   vol: 1.0 },
  brown_2:   { src: 'assets/audio/key_brown_2.mp3',   vol: 1.0 },
  backspace: { src: 'assets/audio/key_backspace.mp3', vol: 0.95 },
  wordClear: { src: 'assets/audio/sfx_word_clear.mp3',  vol: 0.78 },
  roundClear:{ src: 'assets/audio/sfx_round_clear.mp3', vol: 0.88 },
  miss:      { src: 'assets/audio/sfx_miss.mp3',        vol: 0.65 }
};

function setIOSPlaybackSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch (_) {}
}

function makeFallbackPool(src, size, volume) {
  var list = [];
  for (var i = 0; i < size; i++) {
    var a = new Audio(src);
    a.preload = 'auto';
    a.setAttribute('playsinline', '');
    a.setAttribute('webkit-playsinline', '');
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
  var fallbackPools = {};
  var iosMediaKicked = false;

  setIOSPlaybackSession();

  var keys = Object.keys(AUDIO_FILES);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    fallbackPools[k] = makeFallbackPool(AUDIO_FILES[k].src, 3, AUDIO_FILES[k].vol);
  }

  /* Prefetch raw MP3 bytes so decoding completes immediately once AudioContext is created on gesture */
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
      var ret = audioCtx.decodeAudioData(copy, function (decoded) {
        buffers[k] = decoded;
      }, function () {});
      if (ret && typeof ret.then === 'function') {
        ret.then(function (decoded) { buffers[k] = decoded; }).catch(function () {});
      }
    } catch (_) {}
  }

  function decodeAllPending() {
    if (!audioCtx) return;
    var loadedKeys = Object.keys(rawBytes);
    for (var i = 0; i < loadedKeys.length; i++) {
      if (!buffers[loadedKeys[i]]) {
        decodeOne(loadedKeys[i], rawBytes[loadedKeys[i]]);
      }
    }
  }

  function unlock() {
    setIOSPlaybackSession();
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      try {
        if (!audioCtx) {
          audioCtx = new Ctx({ latencyHint: 'interactive' });
        }
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          audioCtx.resume().catch(function () {});
        }
        /* Play 1-sample silent buffer inside gesture to wake iOS AudioContext */
        try {
          var silent = audioCtx.createBuffer(1, 1, 22050);
          var ssrc = audioCtx.createBufferSource();
          ssrc.buffer = silent;
          ssrc.connect(audioCtx.destination);
          ssrc.start(0);
        } catch (_) {}
        decodeAllPending();
      } catch (_) {}
    }

    /* Kick HTML5 <audio> once on first iOS gesture to activate Media channel (bypasses silent switch on iOS) */
    if (!iosMediaKicked) {
      iosMediaKicked = true;
      try {
        var kick = fallbackPools.mahjong_0 && fallbackPools.mahjong_0.list[2];
        if (kick) {
          kick.volume = 0.01;
          var kp = kick.play();
          if (kp && typeof kp.then === 'function') {
            kp.then(function () {
              kick.pause();
              kick.currentTime = 0;
              kick.volume = 1.0;
            }).catch(function () {
              iosMediaKicked = false;
            });
          }
        }
      } catch (_) {}
    }
  }

  function trigger(id) {
    if (muted) return;
    var cfg = AUDIO_FILES[id];
    if (!cfg) return;
    unlock();

    var buf = buffers[id];
    /* ONLY use Web Audio when context is genuinely running AND buffer is decoded */
    if (audioCtx && audioCtx.state === 'running' && buf) {
      try {
        var src = audioCtx.createBufferSource();
        src.buffer = buf;
        var gain = audioCtx.createGain();
        gain.gain.value = cfg.vol;
        src.connect(gain);
        gain.connect(audioCtx.destination);
        src.start(0);
        return;
      } catch (_) {}
    }
    /* Immediate fallback to preloaded <audio> pool (also guarantees sound on very first tap!) */
    playFallback(fallbackPools[id]);
  }

  return {
    get muted() { return muted; },
    get state() { return audioCtx ? audioCtx.state : 'uninitialized'; },
    setMuted: function (m) { muted = !!m; },
    unlock: unlock,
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
