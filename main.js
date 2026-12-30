import { pointerToCanvasUV } from './pointer-coordinates.js';
import {
  DESIGN_W,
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
var viewW = DESIGN_W;
var viewH = 1280;

function getViewportCSS() {
  var vv = window.visualViewport;
  var w = Math.max(240, Math.round((vv && vv.width) || window.innerWidth || 390));
  var h = Math.max(360, Math.round((vv && vv.height) || window.innerHeight || 844));
  return { w: w, h: h };
}

function applyCanvasSize() {
  var vp = getViewportCSS();
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  var nextW = Math.max(1, Math.round(vp.w * dpr));
  var nextH = Math.max(1, Math.round(vp.h * dpr));
  if (canvas.width !== nextW) canvas.width = nextW;
  if (canvas.height !== nextH) canvas.height = nextH;

  var aspect = vp.h / vp.w;
  if (aspect >= 1.28) {
    /* Portrait mobile / narrow window: ALWAYS fill 100% width with viewW = 720 so keys are maximally wide! */
    viewW = DESIGN_W;
    viewH = Math.round(DESIGN_W * aspect);
    scale = canvas.width / viewW;
    ox = 0;
    oy = (canvas.height - viewH * scale) / 2;
  } else {
    /* Landscape desktop / tablet / wide window: center sleek portrait board at full height */
    viewW = DESIGN_W;
    viewH = 1220;
    scale = Math.min(canvas.width / viewW, canvas.height / viewH);
    ox = (canvas.width - viewW * scale) / 2;
    oy = (canvas.height - viewH * scale) / 2;
  }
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
var regions = resolveSafeRegions(null, 'feed', toDesign, viewW, viewH);
var box = computeSafeBox(regions);

var app = {
  canvas: canvas,
  get viewW() { return viewW; },
  get viewH() { return viewH; },
  get font() { return fontFamily; },
  get regions() { return regions; },
  get box() { return box; },
  store: store,
  audio: audio,
  centeredBand: function (yTop, yBottom, gap) {
    return computeCenteredBand(regions, yTop, yBottom, gap, viewW);
  },
  isPointInteractive: function (point, gap) {
    return isPointInteractiveInRegions(regions, point, gap);
  },
  placeCenteredHitbox: function (opts) {
    return placeCenteredHitboxInRegions(regions, opts, viewW);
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
  regions = resolveSafeRegions(lastSnapshot, currentSceneName, toDesign, viewW, viewH);
  box = computeSafeBox(regions);
  if (currentScene && typeof currentScene.onLayout === 'function') {
    currentScene.onLayout();
  }
  if (currentScene) {
    currentScene.render(ctx);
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
        currentScene.render(ctx);
      });
    });
    return;
  }
  currentSceneName = 'feed';
  if (currentScene && currentScene !== feedScene) currentScene.unmount();
  currentScene = feedScene;
  refreshLayout();
  currentScene.mount(app);
  currentScene.render(ctx);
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
window.addEventListener('orientationchange', function () {
  setTimeout(refreshLayout, 80);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', refreshLayout);
}
document.addEventListener('visibilitychange', function () {
  paused = document.hidden;
  if (!paused) {
    lastTime = performance.now();
    refreshLayout();
  }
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
  if (e.pointerType === 'touch' && performance.now() - lastTouchHandledAt < 500) return;
  audio.unlock();
  var p = pointerToDesign(e);
  if (currentScene && typeof currentScene.onPointer === 'function') {
    currentScene.onPointer('pointerdown', p, e);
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
