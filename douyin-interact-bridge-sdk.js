/* Local browser-compatible dy SDK shim; replaced automatically by douyin-interact-bridge-cli during check/pack */
(function (global) {
  if (global.dy && global.dy.__official) return;

  var host = global.dy && typeof global.dy.vibrateShort === 'function' ? global.dy : null;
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

  // iPhone WebKit gives native switches a system tap. The finger must hit
  // the actual control, so align them with the visible canvas targets.
  var iphone = /iPhone/.test(navigator.userAgent + ' ' + navigator.platform);
  var iosVersion = navigator.userAgent.match(/OS (\d+)[_.]/);
  if (!host && iphone && (!iosVersion || Number(iosVersion[1]) >= 18) &&
      'switch' in document.createElement('input')) {
    global.createKeyboardHaptics = function (canvas, press, enable, unlockAudio) {
      var layer = document.createElement('div');
      layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
      canvas.parentNode.appendChild(layer);
      var controls = [];
      var lastLayout = null;

      function makeSwitch() {
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        input.tabIndex = -1;
        input.style.cssText = 'position:absolute;left:0;top:0;margin:0;opacity:0;pointer-events:auto;transform-origin:0 0;touch-action:manipulation;-webkit-appearance:auto;appearance:auto';
        layer.appendChild(input);
        return input;
      }

      var toggle = makeSwitch();
      toggle.setAttribute('aria-label', '开启按键振动');
      toggle.addEventListener('change', enable);
      var baseW = toggle.offsetWidth || 51;
      var baseH = toggle.offsetHeight || 31;
      layer.addEventListener('touchend', unlockAudio, { passive: true });

      // sx/sy: CSS pixels per design unit; ox/oy: CSS offset inside the
      // canvas box. main.js derives them from the live canvas rect, so the
      // native switches follow the canvas even while the mobile browser's
      // address bar expands or collapses and stretches the CSS box.
      return function (button, keys, backspace, sx, sy, ox, oy) {
        // Home and PK draw fresh rectangles every frame. Only update the
        // controls when the visible layout changes, never on each keystroke.
        var first = button || (keys && keys[0]);
        var count = (keys ? keys.length : 0) + (backspace ? 1 : 0);
        if (lastLayout && lastLayout.count === count && lastLayout.sx === sx &&
            lastLayout.sy === sy && lastLayout.ox === ox && lastLayout.oy === oy &&
            (lastLayout.first === first || (first && lastLayout.first &&
              lastLayout.first.x === first.x && lastLayout.first.y === first.y &&
              lastLayout.first.w === first.w && lastLayout.first.h === first.h))) return;
        lastLayout = { first: first, count: count, sx: sx, sy: sy, ox: ox, oy: oy };

        function place(input, rect) {
          input.style.display = 'block';
          input.style.transform = 'translate(' + (ox + rect.x * sx) + 'px,' + (oy + rect.y * sy) + 'px) scale(' +
            (rect.w * sx / baseW) + ',' + (rect.h * sy / baseH) + ')';
        }
        toggle.style.display = 'none';
        if (button) {
          toggle.checked = false;
          place(toggle, button);
        }
        for (var i = 0; i < count; i++) {
          if (!controls[i]) {
            var key = makeSwitch();
            key.setAttribute('aria-hidden', 'true');
            // Start typing on contact, leaving WebKit's native tap intact.
            key.addEventListener('pointerdown', press, { passive: true });
            controls.push(key);
          }
          place(controls[i], keys[i] || backspace);
        }
        for (var j = count; j < controls.length; j++) controls[j].style.display = 'none';
      };
    };
  }

  // On the very first tap, browsers grant vibration access on release.
  var pendingVibration = null;
  function requestBrowserVibration(options) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      pendingVibration = options || {};
      return;
    }
    vibrateBrowser(options);
  }

  // strength: 0..100 slider value from blind-keyboard.js (legacy ids also ok).
  // Android's standard Vibration API only exposes duration, so the slider maps
  // linearly to 0..40ms; WeChat's vibrateShort accepts three type buckets.
  var VIBRATION_MS = { light: 8, medium: 16, heavy: 30 };

  function strengthToMs(strength) {
    if (typeof strength === 'number' && isFinite(strength)) {
      var clamped = Math.max(0, Math.min(100, strength));
      return Math.max(3, Math.round(clamped * 0.4));
    }
    return VIBRATION_MS[strength] || 10;
  }

  function strengthToWxType(strength) {
    if (typeof strength === 'number' && isFinite(strength)) {
      return strength < 34 ? 'light' : strength > 66 ? 'heavy' : 'medium';
    }
    return (strength === 'medium' || strength === 'heavy') ? strength : 'light';
  }

  function vibrateBrowser(options) {
    var ms = strengthToMs(options && options.strength);
    try {
      if (typeof navigator.vibrate === 'function' && navigator.vibrate(ms) !== false) return;
    } catch (_) {}
    if (options && options.fail) options.fail({ errMsg: 'vibrateShort:fail unavailable' });
  }

  function clearPendingVibration() {
    pendingVibration = null;
  }
  document.addEventListener('touchstart', clearPendingVibration, true);
  document.addEventListener('touchcancel', clearPendingVibration);
  document.addEventListener('touchend', function () {
    if (pendingVibration && !document.hidden) vibrateBrowser(pendingVibration);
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
      // The native switch handles the pulse for iPhone taps.
      if (global.createKeyboardHaptics) return;
      // A WeChat web page does not necessarily have the mini-program API.
      var native = host || global.wx;
      if (native && typeof native.vibrateShort === 'function') {
        try {
          var request = { fail: function () { requestBrowserVibration(options); } };
          if (!host) request.type = strengthToWxType(options && options.strength);
          native.vibrateShort(request);
          return;
        } catch (_) {}
      }
      requestBrowserVibration(options);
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
