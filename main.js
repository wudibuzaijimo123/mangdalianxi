import { pointerToCanvasUV } from './pointer-coordinates.js';
import {
  DESIGN_W,
  DESIGN_H,
  resolveSafeRegions,
  computeCenteredBand,
  computeSafeBox,
  isPointInteractiveInRegions,
  placeCenteredHitboxInRegions,
  drawFittedText
} from './safe-layout.js';
import { createCloudProgress } from './cloud-progress.js';
import { createAudioBank } from './audio-bank.js';
import { createScene as createFeedScene } from './scenes/feed.js';

var canvas = document.createElement('canvas');
document.body.appendChild(canvas);
var ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');

var dpr = 1;
var scale = 1;
var ox = 0;
var oy = 0;

function applyCanvasSize() {
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  var nextW = Math.max(1, Math.round(window.innerWidth * dpr));
  var nextH = Math.max(1, Math.round(window.innerHeight * dpr));
  if (canvas.width !== nextW) canvas.width = nextW;
  if (canvas.height !== nextH) canvas.height = nextH;
  scale = Math.min(canvas.width / DESIGN_W, canvas.height / DESIGN_H);
  ox = (canvas.width - DESIGN_W * scale) / 2;
  oy = (canvas.height - DESIGN_H * scale) / 2;
}

function toDesign(x, y) {
  return { x: (x * dpr - ox) / scale, y: (y * dpr - oy) / scale };
}

function pointerToDesign(e) {
  var uv = pointerToCanvasUV(e, canvas);
  if (!uv) return null;
  return {
    x: (uv.x * canvas.width - ox) / scale,
    y: (uv.y * canvas.height - oy) / scale
  };
}

applyCanvasSize();

var fontFamily = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif';
if (typeof dy !== 'undefined' && typeof dy.loadFont === 'function') {
  var loadedFamily = dy.loadFont('fonts/NotoSansSC-Subset.ttf');
  if (loadedFamily) fontFamily = loadedFamily + ', ' + fontFamily;
}

var store = createCloudProgress();
var audio = createAudioBank();

var currentSceneName = 'feed';
var currentScene = null;
var feedScene = createFeedScene();
var detailModulePromise = null;
var detailScene = null;
var paused = false;
var lastSnapshot = null;
var regions = resolveSafeRegions(null, 'feed', toDesign);
var box = computeSafeBox(regions);

var app = {
  canvas: canvas,
  get font() { return fontFamily; },
  get regions() { return regions; },
  get box() { return box; },
  store: store,
  audio: audio,
  centeredBand: function (yTop, yBottom, gap) {
    return computeCenteredBand(regions, yTop, yBottom, gap);
  },
  isPointInteractive: function (point, gap) {
    return isPointInteractiveInRegions(regions, point, gap);
  },
  placeCenteredHitbox: function (opts) {
    return placeCenteredHitboxInRegions(regions, opts);
  },
  drawFittedText: function (c, text, x, y, maxW, baseSize, minSize, weight) {
    return drawFittedText(c, text, x, y, maxW, baseSize, minSize, fontFamily, weight);
  },
  applyDesignTransform: function (c) {
    c.setTransform(scale, 0, 0, scale, ox, oy);
  },
  vibrate: function () {
    if (typeof dy !== 'undefined' && typeof dy.vibrateShort === 'function') {
      dy.vibrateShort({});
    }
  }
};

function refreshLayout() {
  applyCanvasSize();
  regions = resolveSafeRegions(lastSnapshot, currentSceneName, toDesign);
  box = computeSafeBox(regions);
  if (currentScene && typeof currentScene.onLayout === 'function') {
    currentScene.onLayout();
  }
}

function preloadDetailModule() {
  if (!detailModulePromise) {
    detailModulePromise = import('./scenes/detail.js');
  }
  return detailModulePromise;
}

function mountScene(targetName) {
  if (targetName === 'detail') {
    currentSceneName = 'detail';
    preloadDetailModule().then(function (mod) {
      var prep = typeof mod.prepareScene === 'function' ? mod.prepareScene() : Promise.resolve();
      return prep.then(function () {
        if (currentSceneName !== 'detail') return;
        if (!detailScene) detailScene = mod.createScene();
        if (currentScene && currentScene !== detailScene) currentScene.unmount();
        currentScene = detailScene;
        refreshLayout();
        currentScene.mount(app);
      });
    });
    return;
  }
  currentSceneName = 'feed';
  if (currentScene && currentScene !== feedScene) currentScene.unmount();
  currentScene = feedScene;
  refreshLayout();
  currentScene.mount(app);
}

var ready = (typeof dy !== 'undefined' && typeof dy.deferFeedReady === 'function')
  ? dy.deferFeedReady()
  : function () {};

if (typeof dy !== 'undefined' && typeof dy.watchSafeArea === 'function') {
  dy.watchSafeArea(function (snap) {
    lastSnapshot = snap;
    refreshLayout();
  });
}

if (typeof dy !== 'undefined' && typeof dy.onLifecycleChange === 'function') {
  dy.onLifecycleChange(function (state) {
    if (!state) return;
    paused = state.visible === false;
    if (!paused) {
      store.start();
      lastTime = performance.now();
    }
    if (state.scene === 'detail' && currentSceneName !== 'detail') {
      mountScene('detail');
    } else if (state.scene === 'feed' && (currentSceneName !== 'feed' || !currentScene)) {
      mountScene('feed');
    } else if (!currentScene) {
      mountScene(state.scene || 'feed');
    }
  });
} else {
  mountScene('feed');
}

store.start();

window.addEventListener('resize', refreshLayout);
document.addEventListener('visibilitychange', function () {
  paused = document.hidden;
  if (!paused) lastTime = performance.now();
});

/* Zero-latency multi-thumb touchstart for iOS/Android rapid blind-typing (supports two-thumb rollover) */
var lastTouchHandledAt = 0;

canvas.addEventListener('touchstart', function (e) {
  if (e.cancelable) e.preventDefault();
  lastTouchHandledAt = performance.now();
  audio.unlock();
  if (!currentScene || typeof currentScene.onPointer !== 'function') return;
  var changed = e.changedTouches;
  var handled = false;
  if (changed && changed.length > 0) {
    for (var i = 0; i < changed.length; i++) {
      var p = pointerToDesign(changed[i]);
      if (p) {
        currentScene.onPointer('pointerdown', p, changed[i]);
        handled = true;
      }
    }
  }
  if (handled) {
    currentScene.render(ctx);
  }
}, { passive: false });

canvas.addEventListener('touchmove', function (e) {
  if (e.cancelable) e.preventDefault();
}, { passive: false });

canvas.addEventListener('pointerdown', function (e) {
  /* Deduplicate synthesized touch pointerdown when touchstart already fired */
  if (e.pointerType === 'touch' && performance.now() - lastTouchHandledAt < 500) return;
  audio.unlock();
  var p = pointerToDesign(e);
  if (currentScene && typeof currentScene.onPointer === 'function') {
    currentScene.onPointer('pointerdown', p, e);
    /* Immediate synchronous paint on key press to minimize input-to-photon latency */
    currentScene.render(ctx);
  }
}, { passive: true });

['pointermove', 'pointerup', 'pointercancel'].forEach(function (evName) {
  canvas.addEventListener(evName, function (e) {
    if (e.pointerType === 'touch') return;
    var p = pointerToDesign(e);
    if (currentScene && typeof currentScene.onPointer === 'function') {
      currentScene.onPointer(evName, p, e);
    }
  }, { passive: true });
});

var lastTime = performance.now();
function loop(now) {
  if (!paused && currentScene) {
    var dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    currentScene.update(dt);
    currentScene.render(ctx);
  } else {
    lastTime = now;
  }
  requestAnimationFrame(loop);
}

if (currentScene) {
  currentScene.render(ctx);
}
ready();
preloadDetailModule();
requestAnimationFrame(loop);
