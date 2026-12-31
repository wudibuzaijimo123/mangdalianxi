import { DESIGN_W, drawFittedText } from '../safe-layout.js?v=13';
import { KEY_SOUNDS } from '../audio-bank.js?v=13';
import {
  THEMES,
  WORD_PACKS,
  ROUND_SIZE,
  game,
  getTheme,
  getLiveElapsedSec,
  getLiveAccuracy,
  setTheme,
  setSound,
  handleVibrationTap,
  handleVibrationPanelPointer,
  drawVibrationPanel,
  isVibrationPanelOpen,
  toggleMode,
  selectPack,
  skipWord,
  resetRound,
  openLeaderboard,
  closeLeaderboard,
  pressKey,
  pressBackspace,
  updateGame,
  fillRoundRect,
  hitTest,
  drawFullBleedBackground,
  drawProgressDashes,
  drawWordPromptAndSlots,
  buildKeyboardLayout,
  drawKeyboard,
  drawPillButton,
  drawVibrationButton,
  drawEffects,
  drawCompletionCard,
  drawLeaderboardOverlay,
  handleLeaderboardTap
} from '../blind-keyboard.js?v=18';
import { drawPkOverlay, handlePkTap } from '../pk-ui.js?v=18';

export function prepareScene() {
  return Promise.resolve();
}

export function createScene() {
  var app = null;
  var ui = {
    backBtn: null,
    boardBtn: null,
    modeTopBtn: null,
    packBtns: [],
    soundBtns: [],
    vibrationBtn: null,
    card: null,
    keyboard: null,
    skipBtn: null,
    switchModeBtn: null,
    resetBtn: null,
    themeBtns: [],
    summaryBtns: {},
    lbBtns: {},
    pkBtns: {}
  };
  var topY = 14;
  var promptTopY = 300;
  var compact = false;

  function computeLayout() {
    if (!app) return;
    var vw = app.viewW || DESIGN_W;
    var cx = vw / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var availW = Math.max(360, sa.right - sa.left);
    var availH = Math.max(660, sa.bottom - sa.top);

    var cardW = Math.min(vw - 12, Math.max(540, Math.floor(availW - 4)));
    var leftX = Math.round(cx - cardW / 2);
    var innerW = cardW - 14;
    var innerLeft = Math.round(cx - innerW / 2);

    compact = availH < 1180;
    var navH = compact ? 52 : 58;
    var packH = compact ? 50 : 56;
    var sndH = compact ? 46 : 52;
    var gapSm = compact ? 10 : 12;
    var statusH = compact ? 70 : 78;
    var minPromptH = compact ? 166 : 192;
    var actH = compact ? 72 : 82;
    var themeH = compact ? 58 : 68;

    var topChromeH = navH + gapSm + packH + gapSm + sndH + gapSm;
    var maxKbH = Math.max(230, availH - topChromeH - statusH - minPromptH - gapSm * 3 - actH - themeH - 22);

    topY = Math.round(sa.top + 6);
    var cardTop = topY + topChromeH;
    var cardBottom = Math.round(sa.bottom - 6);
    var maxCardH = Math.min(availH - topChromeH - 12, 1140);
    if (cardBottom - cardTop > maxCardH) {
      var extra = (cardBottom - cardTop) - maxCardH;
      topY += Math.round(extra * 0.45);
      cardTop = topY + topChromeH;
      cardBottom = cardTop + maxCardH;
    }

    ui.backBtn = { x: leftX, y: topY, w: 120, h: navH };
    ui.boardBtn = { x: leftX + cardW - 268, y: topY, w: 118, h: navH };
    ui.modeTopBtn = { x: leftX + cardW - 142, y: topY, w: 142, h: navH };

    var packY = topY + navH + gapSm;
    var pGap = 6;
    var pW = Math.floor((cardW - pGap * (WORD_PACKS.length - 1)) / WORD_PACKS.length);
    ui.packBtns = [];
    for (var i = 0; i < WORD_PACKS.length; i++) {
      ui.packBtns.push({ index: i, x: leftX + i * (pW + pGap), y: packY, w: pW, h: packH });
    }

    var sndY = packY + packH + gapSm;
    var sGap = 8;
    var sW = Math.floor((cardW - sGap * KEY_SOUNDS.length) / (KEY_SOUNDS.length + 1));
    ui.soundBtns = [];
    for (var s = 0; s < KEY_SOUNDS.length; s++) {
      ui.soundBtns.push({ index: s, x: leftX + s * (sW + sGap), y: sndY, w: sW, h: sndH });
    }
    ui.vibrationBtn = { x: leftX + KEY_SOUNDS.length * (sW + sGap), y: sndY, w: sW, h: sndH };

    ui.card = { x: leftX, y: cardTop, w: cardW, h: cardBottom - cardTop };

    var themeY = cardBottom - themeH - 14;
    var tGap = 10;
    var tW = Math.floor((innerW - tGap * 2) / 3);
    ui.themeBtns = [];
    for (var t = 0; t < THEMES.length; t++) {
      ui.themeBtns.push({ index: t, x: innerLeft + t * (tW + tGap), y: themeY, w: tW, h: themeH });
    }

    var actY = themeY - gapSm - actH;
    var aGap = 10;
    var btnW1 = Math.floor((innerW - aGap * 2) * 0.27);
    var btnW2 = Math.floor((innerW - aGap * 2) * 0.46);
    var btnW3 = innerW - aGap * 2 - btnW1 - btnW2;
    ui.skipBtn = { x: innerLeft, y: actY, w: btnW1, h: actH };
    ui.switchModeBtn = { x: innerLeft + btnW1 + aGap, y: actY, w: btnW2, h: actH };
    ui.resetBtn = { x: innerLeft + btnW1 + btnW2 + aGap * 2, y: actY, w: btnW3, h: actH };

    var kbProbe = buildKeyboardLayout(cx, 0, innerW, maxKbH);
    var kbTop = actY - gapSm - kbProbe.chassis.h;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, innerW, maxKbH);

    var upperTop = cardTop + statusH;
    var upperH = Math.max(minPromptH, kbTop - upperTop);
    var promptBlockH = compact ? 166 : 188;
    promptTopY = Math.round(upperTop + Math.max(4, (upperH - promptBlockH) * 0.46));
  }

  return {
    mount: function (nextApp) {
      app = nextApp;
      computeLayout();
    },
    unmount: function () {
      ui.summaryBtns = {};
      ui.lbBtns = {};
    },
    onLayout: function () {
      computeLayout();
    },
    update: function (dt) {
      updateGame(dt);
      return true;
    },
    onKeyDown: function (e) {
      if (!app) return false;
      var code = e.code || '';
      var key = e.key || '';
      if (game.showLeaderboard) {
        if (code === 'Escape') { closeLeaderboard(); return true; }
        return false;
      }
      if (game.roundComplete) {
        if (code === 'Enter' || code === 'Space') { resetRound(); return true; }
        return false;
      }
      if (code === 'Backspace') {
        pressBackspace(ui.keyboard ? ui.keyboard.backspace : null, app);
        return true;
      }
      if (code === 'Tab') {
        skipWord(app.audio);
        return true;
      }
      var targetId = null;
      if (game.mode === '26') {
        var lm = code.match(/^Key([A-Z])$/);
        if (lm) targetId = lm[1].toLowerCase();
        else if (/^[a-zA-Z]$/.test(key)) targetId = key.toLowerCase();
      } else {
        var nm = code.match(/^(?:Digit|Numpad)([1-9])$/);
        if (nm) targetId = nm[1];
        else if (/^[1-9]$/.test(key)) targetId = key;
      }
      if (targetId && ui.keyboard) {
        var keyRect = null;
        for (var i = 0; i < ui.keyboard.keys.length; i++) {
          if (ui.keyboard.keys[i].id === targetId) { keyRect = ui.keyboard.keys[i]; break; }
        }
        if (keyRect) {
          pressKey(targetId, keyRect, app);
          return true;
        }
      }
      return false;
    },
    onPointer: function (type, p, ev) {
      if (!p || !app) return;
      if (handleVibrationPanelPointer(type, p, ev, app)) return;
      if (type !== 'pointerdown') return;

      if (game.showLeaderboard) {
        handleLeaderboardTap(p, ui.lbBtns, app);
        return;
      }
      if (app.pk && app.pk.state.active && app.pk.state.phase !== 'playing') {
        handlePkTap(p, ui.pkBtns, app, function () {
          toggleMode(app.audio);
          computeLayout();
        });
        return;
      }

      if (hitTest(ui.backBtn, p)) {
        if (typeof dy !== 'undefined' && typeof dy.exitDetail === 'function') dy.exitDetail();
        return;
      }
      if (hitTest(ui.boardBtn, p)) {
        openLeaderboard();
        return;
      }
      if (hitTest(ui.modeTopBtn, p) || hitTest(ui.switchModeBtn, p)) {
        toggleMode(app.audio);
        computeLayout();
        return;
      }
      for (var i = 0; i < ui.packBtns.length; i++) {
        if (hitTest(ui.packBtns[i], p)) {
          selectPack(ui.packBtns[i].index);
          return;
        }
      }
      for (var s = 0; s < ui.soundBtns.length; s++) {
        if (hitTest(ui.soundBtns[s], p)) {
          setSound(ui.soundBtns[s].index, app.audio);
          return;
        }
      }
      if (handleVibrationTap(p, ui.vibrationBtn, app)) {
        return;
      }
      if (hitTest(ui.skipBtn, p)) {
        skipWord(app.audio);
        return;
      }
      if (hitTest(ui.resetBtn, p)) {
        resetRound();
        return;
      }
      for (var t = 0; t < ui.themeBtns.length; t++) {
        if (hitTest(ui.themeBtns[t], p)) {
          setTheme(ui.themeBtns[t].index);
          return;
        }
      }

      if (game.roundComplete && ui.summaryBtns) {
        if (hitTest(ui.summaryBtns.replayRect, p)) {
          resetRound();
          return;
        }
        if (hitTest(ui.summaryBtns.boardRect, p)) {
          openLeaderboard();
          return;
        }
        if (hitTest(ui.summaryBtns.switchRect, p)) {
          toggleMode(app.audio);
          resetRound();
          computeLayout();
          return;
        }
        return;
      }

      if (ui.keyboard) {
        if (hitTest(ui.keyboard.backspace, p)) {
          pressBackspace(ui.keyboard.backspace, app);
          return;
        }
        for (var k = 0; k < ui.keyboard.keys.length; k++) {
          if (hitTest(ui.keyboard.keys[k], p)) {
            pressKey(ui.keyboard.keys[k].id, ui.keyboard.keys[k], app);
            return;
          }
        }
      }
    },
    render: function (ctx) {
      if (!app || !ui.card) return;
      var theme = getTheme();
      var cx = (app.viewW || DESIGN_W) / 2;

      drawFullBleedBackground(ctx, app.canvas.width, app.canvas.height);
      app.applyDesignTransform(ctx);

      drawPillButton(ctx, ui.backBtn, '← 返回', { radius: 16, fontSize: 21 }, app.font);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字盲打', ui.backBtn.x + ui.backBtn.w + 14, topY + ui.backBtn.h / 2, 165, compact ? 27 : 30, 20, app.font, '800');
      drawPillButton(ctx, ui.boardBtn, '排行榜', { active: true, radius: 16, fontSize: 20 }, app.font);
      drawPillButton(ctx, ui.modeTopBtn, game.mode === '26' ? '26键 ⇄ 9键' : '9键 ⇄ 26键', { active: true, radius: 16, fontSize: 19 }, app.font);

      for (var i = 0; i < ui.packBtns.length; i++) {
        var pb = ui.packBtns[i];
        drawPillButton(ctx, pb, WORD_PACKS[pb.index].label, {
          active: game.packIndex === pb.index,
          radius: 14,
          fontSize: compact ? 18 : 20
        }, app.font);
      }

      for (var s = 0; s < ui.soundBtns.length; s++) {
        var sb = ui.soundBtns[s];
        drawPillButton(ctx, sb, '♪ ' + KEY_SOUNDS[sb.index].label, {
          active: game.soundIndex === sb.index,
          radius: 14,
          fontSize: compact ? 19 : 21
        }, app.font);
      }
      drawVibrationButton(ctx, ui.vibrationBtn, app.font);

      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 24);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Live Timer + Live Accuracy + Round Progress */
      var statY = ui.card.y + 32;
      var sec = getLiveElapsedSec();
      var acc = getLiveAccuracy();
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accent;
      drawFittedText(ctx, '用时 ' + sec.toFixed(1) + 's', ui.card.x + 18, statY, 170, compact ? 23 : 25, 18, app.font, '800');
      ctx.fillStyle = acc >= 85 ? theme.perfect : acc >= 60 ? theme.near : theme.miss;
      drawFittedText(ctx, '准确率 ' + acc + '%', ui.card.x + 196, statY, 170, compact ? 23 : 25, 18, app.font, '700');

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, '本轮 ' + game.wordResults.length + ' / ' + ROUND_SIZE + ' 词', ui.card.x + ui.card.w - 18, statY, 190, compact ? 20 : 22, 16, app.font, '600');

      drawProgressDashes(ctx, ui.card.x + 18, ui.card.y + 58, ui.card.w - 36);
      drawWordPromptAndSlots(ctx, cx, promptTopY, ui.card.w, app.font, compact);

      if (game.roundComplete) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns, ui.keyboard.chassis.h);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      drawPillButton(ctx, ui.skipBtn, '换个词', { radius: 18, fontSize: compact ? 22 : 24 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', { primary: true, radius: 18, fontSize: compact ? 23 : 25 }, app.font);
      drawPillButton(ctx, ui.resetBtn, '换新轮', { radius: 18, fontSize: compact ? 22 : 24 }, app.font);

      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 34,
          fontSize: compact ? 21 : 23
        }, app.font);
      }

      drawEffects(ctx, app.font);

      if (app.pk && app.pk.state.active && app.pk.state.phase !== 'playing') {
        ui.pkBtns = {};
        drawPkOverlay(ctx, app, ui.pkBtns);
      }
      if (game.showLeaderboard) {
        ui.lbBtns = {};
        drawLeaderboardOverlay(ctx, app, ui.lbBtns);
      }
      if (isVibrationPanelOpen() && game.vibration === 'on' && !game.showLeaderboard &&
          !(app.pk && app.pk.state.active && app.pk.state.phase !== 'playing')) {
        drawVibrationPanel(ctx, app, ui.vibrationBtn);
      }
      if (app.syncHapticTargets) app.syncHapticTargets(ui);
    }
  };
}
