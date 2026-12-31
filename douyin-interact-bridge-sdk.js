/* Local browser-compatible dy SDK shim; replaced automatically by douyin-interact-bridge-cli during check/pack */
(function (global) {
  if (global.dy && global.dy.__official) return;

  var scene = 'feed';
  var visible = !document.hidden;
  var lifecycleListeners = [];
  var safeAreaListeners = [];
  var STORAGE_KEY = 'blind_keyboard_dy_archive_v1';

  try {
    var sp = new URLSearchParams(window.location.search);
    if (sp.get('scene') === 'detail') scene = 'detail';
  } catch (_) {}

  function getViewportSize() {
    var vv = window.visualViewport;
    return {
      w: Math.round((vv && vv.width) || window.innerWidth || 390),
      h: Math.round((vv && vv.height) || window.innerHeight || 844)
    };
  }

  function getMockSafeArea() {
    var vp = getViewportSize();
    var w = vp.w;
    var h = vp.h;
    /* Standalone browser / iPhone Safari: use full comfortable viewport with modest notch/home inset */
    var topPad = Math.max(10, Math.round(h * 0.025));
    var botPad = Math.max(12, Math.round(h * 0.025));
    var sidePad = Math.max(6, Math.round(w * 0.02));
    return {
      safeArea: { left: sidePad, top: topPad, right: w - sidePad, bottom: h - botPad },
      avoidAreas: []
    };
  }

  function emitLifecycle(reason) {
    var state = { scene: scene, visible: visible, reason: reason || 'sync' };
    lifecycleListeners.slice().forEach(function (fn) {
      try { fn(state); } catch (_) {}
    });
  }

  function emitSafeArea() {
    var snap = getMockSafeArea();
    safeAreaListeners.slice().forEach(function (fn) {
      try { fn(snap); } catch (_) {}
    });
  }

  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden;
    emitLifecycle(visible ? 'show' : 'hide');
  });

  window.addEventListener('resize', function () {
    emitSafeArea();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      emitSafeArea();
    });
  }

  // On the very first tap, browsers grant vibration access on release.
  var pendingVibration = null;
  function vibrateShort(options) {
    try {
      if (typeof navigator.vibrate === 'function' && navigator.vibrate(10) !== false) return;
    } catch (_) {}
    if (options && options.fail) options.fail({ errMsg: 'vibrateShort:fail unavailable' });
  }

  function clearPendingVibration() {
    pendingVibration = null;
  }
  document.addEventListener('touchstart', clearPendingVibration, true);
  document.addEventListener('touchcancel', clearPendingVibration);
  document.addEventListener('touchend', function () {
    if (pendingVibration && !document.hidden) vibrateShort(pendingVibration);
    clearPendingVibration();
  });

  global.dy = {
    deferFeedReady: function () {
      var done = false;
      return function () {
        if (done) return;
        done = true;
        global.__DY_FEED_READY__ = true;
      };
    },
    onLifecycleChange: function (fn) {
      if (typeof fn !== 'function') return function () {};
      lifecycleListeners.push(fn);
      try { fn({ scene: scene, visible: visible, reason: 'init' }); } catch (_) {}
      return function () {
        var idx = lifecycleListeners.indexOf(fn);
        if (idx >= 0) lifecycleListeners.splice(idx, 1);
      };
    },
    watchSafeArea: function (fn) {
      if (typeof fn !== 'function') return function () {};
      safeAreaListeners.push(fn);
      try { fn(getMockSafeArea()); } catch (_) {}
      return function () {
        var idx = safeAreaListeners.indexOf(fn);
        if (idx >= 0) safeAreaListeners.splice(idx, 1);
      };
    },
    enterDetail: function () {
      if (scene === 'detail') return;
      scene = 'detail';
      emitSafeArea();
      emitLifecycle('scene');
    },
    exitDetail: function () {
      if (scene === 'feed') return;
      scene = 'feed';
      emitSafeArea();
      emitLifecycle('scene');
    },
    vibrateShort: function (options) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
        pendingVibration = options || {};
        return;
      }
      vibrateShort(options);
    },
    loadArchive: function () {
      return new Promise(function (resolve) {
        try {
          var raw = window.localStorage.getItem(STORAGE_KEY);
          resolve(raw ? JSON.parse(raw) : null);
        } catch (_) {
          resolve(null);
        }
      });
    },
    saveArchive: function (data) {
      return new Promise(function (resolve) {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          resolve(true);
        } catch (_) {
          resolve(false);
        }
      });
    }
  };
})(window);
