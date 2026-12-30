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

  function getMockSafeArea() {
    var w = window.innerWidth || 360;
    var h = window.innerHeight || 780;
    if (scene === 'detail') {
      return {
        safeArea: { left: Math.round(w * 0.03), top: Math.round(h * 0.06), right: Math.round(w * 0.97), bottom: Math.round(h * 0.96) },
        avoidAreas: []
      };
    }
    return {
      safeArea: { left: Math.round(w * 0.03), top: Math.round(h * 0.10), right: Math.round(w * 0.97), bottom: Math.round(h * 0.82) },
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
    vibrateShort: function () {
      try {
        if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(10);
      } catch (_) {}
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
