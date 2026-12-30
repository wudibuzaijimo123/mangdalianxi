import { DESIGN_W, drawFittedText } from '../safe-layout.js?v=6';
import { KEY_SOUNDS } from '../audio-bank.js?v=6';
import {
  THEMES,
  ROUND_SIZE,
  game,
  getTheme,
  getLiveElapsedSec,
  getLiveAccuracy,
  setTheme,
  cycleSound,
  toggleMode,
  skipWord,
  resetRound,
  openLeaderboard,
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
  drawEffects,
  drawCompletionCard,
  drawLeaderboardOverlay,
  handleLeaderboardTap
} from '../blind-keyboard.js?v=6';

export function createScene() {
  var app = null;
  var ui = {
    card: null,
    boardBtn: null,
    soundBtn: null,
    modeTopBtn: null,
    keyboard: null,
    skipBtn: null,
    switchModeBtn: null,
    themeBtns: [],
    detailBtn: null,
    summaryBtns: {},
    lbBtns: {}
  };
  var headerY = 20;
  var promptTopY = 170;
  var compact = false;

  function computeLayout() {
    if (!app) return;
    var vw = app.viewW || DESIGN_W;
    var cx = vw / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var availW = Math.max(360, sa.right - sa.left);
    var availH = Math.max(660, sa.bottom - sa.top);

    var cardW = Math.min(vw - 12, Math.max(540, Math.floor(availW - 4)));
    var cardX = Math.round(cx - cardW / 2);
    var innerW = cardW - 14;
    var innerLeft = Math.round(cx - innerW / 2);

    compact = availH < 1040;
    var headerH = compact ? 48 : 54;
    var statusH = compact ? 80 : 90;
    var actH = compact ? 74 : 84;
    var themeH = compact ? 62 : 70;
    var ctaH = compact ? 76 : 86;
    var gap = compact ? 12 : 16;

    var minPromptH = compact ? 168 : 194;
    var bottomStackFixed = gap + actH + gap + themeH + 16 + gap + ctaH;
    var maxKbH = Math.max(240, availH - headerH - statusH - minPromptH - bottomStackFixed - 16);

    headerY = Math.round(sa.top + 6);
    var cardTop = headerY + headerH;
    var ctaY = Math.round(sa.bottom - ctaH - 6);
    var cardBottom = ctaY - gap;

    var maxCardH = Math.min(availH - headerH - ctaH - gap - 12, 1240);
    if (cardBottom - cardTop > maxCardH) {
      var extra = (cardBottom - cardTop) - maxCardH;
      headerY += Math.round(extra * 0.45);
      cardTop = headerY + headerH;
      cardBottom = cardTop + maxCardH;
      ctaY = cardBottom + gap;
    }

    ui.boardBtn = { x: cardX + cardW - 134, y: headerY + 2, w: 130, h: headerH - 8 };
    ui.card = { x: cardX, y: cardTop, w: cardW, h: cardBottom - cardTop };
    ui.detailBtn = { x: innerLeft, y: ctaY, w: innerW, h: ctaH };

    ui.soundBtn = { x: cardX + cardW - 266, y: cardTop + 14, w: 130, h: 46 };
    ui.modeTopBtn = { x: cardX + cardW - 128, y: cardTop + 14, w: 112, h: 46 };

    var themeY = cardBottom - themeH - 16;
    var themeGap = 10;
    var themeW = Math.floor((innerW - themeGap * 2) / 3);
    ui.themeBtns = [];
    for (var i = 0; i < THEMES.length; i++) {
      ui.themeBtns.push({
        index: i,
        x: innerLeft + i * (themeW + themeGap),
        y: themeY,
        w: themeW,
        h: themeH
      });
    }

    var actY = themeY - gap - actH;
    var skipW = Math.round(innerW * 0.35);
    var btnGap = 12;
    ui.skipBtn = { x: innerLeft, y: actY, w: skipW, h: actH };
    ui.switchModeBtn = { x: innerLeft + skipW + btnGap, y: actY, w: innerW - skipW - btnGap, h: actH };

    var kbProbe = buildKeyboardLayout(cx, 0, innerW, maxKbH);
    var kbTop = actY - gap - kbProbe.chassis.h;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, innerW, maxKbH);

    var upperTop = cardTop + statusH;
    var upperH = Math.max(minPromptH, kbTop - upperTop);
    var promptBlockH = compact ? 168 : 190;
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
    onPointer: function (type, p) {
      if (type !== 'pointerdown' || !p || !app) return;

      if (game.showLeaderboard) {
        handleLeaderboardTap(p, ui.lbBtns, app);
        return;
      }

      if (hitTest(ui.boardBtn, p)) {
        openLeaderboard();
        return;
      }
      if (hitTest(ui.soundBtn, p)) {
        cycleSound(app.audio);
        return;
      }
      if (hitTest(ui.modeTopBtn, p) || hitTest(ui.switchModeBtn, p)) {
        toggleMode(app.audio);
        computeLayout();
        return;
      }
      if (hitTest(ui.skipBtn, p)) {
        skipWord(app.audio);
        return;
      }
      if (hitTest(ui.detailBtn, p)) {
        if (typeof dy !== 'undefined' && typeof dy.enterDetail === 'function') {
          dy.enterDetail();
        }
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
        for (var i = 0; i < ui.keyboard.keys.length; i++) {
          var k = ui.keyboard.keys[i];
          if (hitTest(k, p)) {
            pressKey(k.id, k, app);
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

      /* Top brand title + Local Leaderboard pill */
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字母盲打键盘', ui.card.x + 8, headerY + (compact ? 21 : 24), 350, compact ? 32 : 35, 24, app.font, '800');
      drawPillButton(ctx, ui.boardBtn, '排行榜', { active: true, radius: 14, fontSize: 20 }, app.font);

      /* Full-screen frosted studio container */
      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 24);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Live Timer + Live Accuracy + Round Progress + Sound + Mode */
      var statY = ui.card.y + 37;
      var sec = getLiveElapsedSec();
      var acc = getLiveAccuracy();
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accent;
      drawFittedText(ctx, sec.toFixed(1) + 's', ui.card.x + 18, statY, 108, 27, 20, app.font, '800');

      ctx.fillStyle = acc >= 85 ? theme.perfect : acc >= 60 ? theme.near : theme.miss;
      drawFittedText(ctx, '准率 ' + acc + '%', ui.card.x + 126, statY, 146, 24, 18, app.font, '700');

      ctx.textAlign = 'center';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, game.wordResults.length + '/' + ROUND_SIZE, ui.card.x + 360, statY, 96, 22, 17, app.font, '600');

      var sndLabel = '键音·' + KEY_SOUNDS[game.soundIndex].label.slice(0, 2);
      drawPillButton(ctx, ui.soundBtn, sndLabel, { radius: 14, fontSize: 19 }, app.font);
      drawPillButton(ctx, ui.modeTopBtn, (game.mode === '26' ? '26 键 ⇄' : '9 键 ⇄'), { active: true, radius: 14, fontSize: 20 }, app.font);

      drawProgressDashes(ctx, ui.card.x + 18, ui.card.y + 72, ui.card.w - 36);
      drawWordPromptAndSlots(ctx, cx, promptTopY, ui.card.w, app.font, compact);

      if (game.roundComplete) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns, ui.keyboard.chassis.h);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      drawPillButton(ctx, ui.skipBtn, '换个词', { radius: 18, fontSize: compact ? 24 : 26 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', { radius: 18, fontSize: compact ? 24 : 26 }, app.font);

      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 34,
          fontSize: compact ? 21 : 23
        }, app.font);
      }

      drawPillButton(ctx, ui.detailBtn, '切换词库 · 120词随机 / 3轴体 / 榜单 →', { primary: true, radius: 20, fontSize: compact ? 22 : 24 }, app.font);

      drawEffects(ctx, app.font);

      if (game.showLeaderboard) {
        ui.lbBtns = {};
        drawLeaderboardOverlay(ctx, app, ui.lbBtns);
      }
    }
  };
}
