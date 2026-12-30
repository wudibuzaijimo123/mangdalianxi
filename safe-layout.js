export const DESIGN_W = 720;
export const DESIGN_H = 1560;

const SAFE_FEED_FALLBACK = {
  left: DESIGN_W * 0.04,
  top: DESIGN_H * 0.11,
  right: DESIGN_W * 0.96,
  bottom: DESIGN_H * 0.82
};

const SAFE_DETAIL_FALLBACK = {
  left: DESIGN_W * 0.04,
  top: DESIGN_H * 0.07,
  right: DESIGN_W * 0.96,
  bottom: DESIGN_H * 0.95
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function resolveSafeRegions(snapshot, scene, toDesign) {
  var fallback = scene === 'detail' ? SAFE_DETAIL_FALLBACK : SAFE_FEED_FALLBACK;
  if (!snapshot || !snapshot.safeArea || typeof toDesign !== 'function') {
    return { safeArea: Object.assign({}, fallback), avoidAreas: [] };
  }
  var sa = snapshot.safeArea;
  var tl = toDesign(sa.left || 0, sa.top || 0);
  var br = toDesign(sa.right || 0, sa.bottom || 0);
  var safeArea = {
    left: clamp(tl.x, 0, DESIGN_W),
    top: clamp(tl.y, 0, DESIGN_H),
    right: clamp(br.x, 0, DESIGN_W),
    bottom: clamp(br.y, 0, DESIGN_H)
  };
  if (safeArea.right - safeArea.left < 300 || safeArea.bottom - safeArea.top < 420) {
    safeArea = Object.assign({}, fallback);
  }
  var avoidAreas = [];
  if (Array.isArray(snapshot.avoidAreas)) {
    for (var i = 0; i < snapshot.avoidAreas.length; i++) {
      var a = snapshot.avoidAreas[i];
      if (!a) continue;
      var atl = toDesign(a.left || 0, a.top || 0);
      var abr = toDesign(a.right || 0, a.bottom || 0);
      if (abr.x > atl.x && abr.y > atl.y) {
        avoidAreas.push({ left: atl.x, top: atl.y, right: abr.x, bottom: abr.y });
      }
    }
  }
  return { safeArea: safeArea, avoidAreas: avoidAreas };
}

export function computeCenteredBand(regions, yTop, yBottom, avoidGap) {
  var gap = typeof avoidGap === 'number' ? avoidGap : 8;
  var sa = regions.safeArea;
  var cx = DESIGN_W / 2;
  var sL = sa.left + gap;
  var sR = sa.right - gap;
  for (var i = 0; i < regions.avoidAreas.length; i++) {
    var a = regions.avoidAreas[i];
    if (a.bottom + gap <= yTop || a.top - gap >= yBottom) continue;
    var aL = a.left - gap;
    var aR = a.right + gap;
    if (aR <= cx) {
      if (aR > sL) sL = aR;
    } else if (aL >= cx) {
      if (aL < sR) sR = aL;
    } else {
      return { left: cx, right: cx, width: 0, cx: cx, centerBlocked: true };
    }
  }
  var half = Math.max(0, Math.min(cx - sL, sR - cx));
  return { left: cx - half, right: cx + half, width: half * 2, cx: cx, centerBlocked: false };
}

export function computeSafeBox(regions) {
  var sa = regions.safeArea;
  return { left: sa.left, top: sa.top, right: sa.right, bottom: sa.bottom };
}

export function isPointInteractiveInRegions(regions, point, gap) {
  if (!point) return false;
  var g = typeof gap === 'number' ? gap : 0;
  var sa = regions.safeArea;
  if (point.x < sa.left + g || point.x > sa.right - g || point.y < sa.top + g || point.y > sa.bottom - g) {
    return false;
  }
  for (var i = 0; i < regions.avoidAreas.length; i++) {
    var a = regions.avoidAreas[i];
    if (point.x >= a.left - g && point.x <= a.right + g && point.y >= a.top - g && point.y <= a.bottom + g) {
      return false;
    }
  }
  return true;
}

export function placeCenteredHitboxInRegions(regions, opts) {
  var width = opts.width || 300;
  var height = opts.height || 88;
  var hardMinWidth = opts.hardMinWidth || Math.min(width, 160);
  var preferredY = typeof opts.preferredY === 'number' ? opts.preferredY : regions.safeArea.bottom - height - (opts.bottomGap || 12);
  var sa = regions.safeArea;
  var y = clamp(preferredY, sa.top + 4, sa.bottom - height - 4);
  var band = computeCenteredBand(regions, y, y + height, opts.avoidGap || 8);
  var w = band.width >= width ? width : Math.max(hardMinWidth, Math.floor(band.width));
  return { x: DESIGN_W / 2 - w / 2, y: y, w: w, h: height, reason: 'fit', collided: false };
}

const TEXT_SIZE_CACHE = new Map();

export function drawFittedText(ctx, text, x, y, maxW, baseSize, minSize, fontFamily, weight) {
  var wPrefix = weight ? weight + ' ' : '';
  var cacheKey = text + '|' + Math.round(maxW) + '|' + baseSize + '|' + minSize + '|' + wPrefix;
  var size = TEXT_SIZE_CACHE.get(cacheKey);
  if (size === undefined) {
    size = baseSize;
    ctx.font = wPrefix + size + 'px ' + fontFamily;
    while (size > minSize && ctx.measureText(text).width > maxW) {
      size -= 2;
      ctx.font = wPrefix + size + 'px ' + fontFamily;
    }
    if (TEXT_SIZE_CACHE.size > 400) TEXT_SIZE_CACHE.clear();
    TEXT_SIZE_CACHE.set(cacheKey, size);
  } else {
    ctx.font = wPrefix + size + 'px ' + fontFamily;
  }
  ctx.fillText(text, x, y);
  return size;
}
