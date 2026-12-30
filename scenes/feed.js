import { DESIGN_W, drawFittedText } from '../safe-layout.js';
import { KEY_SOUNDS } from '../audio-bank.js';
import {
  THEMES,
  ROUND_SIZE,
  game,
  getTheme,
  setTheme,
  cycleSound,
  toggleMode,
  skipWord,
  resetRound,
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
  drawCompletionCard
} from '../blind-keyboard.js';

export function createScene() {
  var app = null;
  var ui = {
    card: null,
    soundBtn: null,
    modeTopBtn: null,
    keyboard: null,
    skipBtn: null,
    switchModeBtn: null,
    themeBtns: [],
    detailBtn: null,
    summaryBtns: {}
  };
  var headerY = 44;
  var promptTopY = 190;
  var compact = false;

  function computeLayout() {
    if (!app) return;
    var cx = (app.viewW || DESIGN_W) / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var availW = Math.max(360, sa.right - sa.left);
    var availH = Math.max(680, sa.bottom - sa.top);

    var cardW = Math.min(688, Math.max(540, Math.floor(availW - 8)));
    var cardX = Math.round(cx - cardW / 2);

    /* Dynamically adapt key height & vertical rhythm to fit ANY viewport height cleanly */
    compact = availH < 1060;
    var headerH = compact ? 42 : 52;
    var statusH = compact ? 82 : 96;
    var promptH = compact ? 174 : 202;
    var actH = compact ? 74 : 86;
    var themeH = compact ? 60 : 70;
    var ctaH = compact ? 74 : 86;
    var gap = compact ? 12 : 15;

    var fixedNonKeyH = headerH + statusH + promptH + actH + themeH + ctaH + gap * 4 + 78;
    var roomFor3KeyRows = availH - fixedNonKeyH;
    var keyH = Math.max(68, Math.min(104, Math.floor((roomFor3KeyRows - 22) / 3)));

    var kbProbe = buildKeyboardLayout(cx, 0, cardW - 24, keyH);
    var totalH = headerH + statusH + promptH + kbProbe.chassis.h + gap + actH + gap + themeH + 18 + gap + ctaH;

    /* Vertically center comfortably (slightly lower bias on tall screens for natural thumb reach) */
    var freeY = Math.max(0, availH - totalH);
    var topBias = availH > 1200 ? 0.56 : 0.50;
    headerY = Math.round(sa.top + freeY * topBias);

    var cardTop = headerY + headerH;
    promptTopY = cardTop + statusH;

    ui.soundBtn = { x: cardX + cardW - 288, y: cardTop + 14, w: 142, h: 46 };
    ui.modeTopBtn = { x: cardX + cardW - 136, y: cardTop + 14, w: 118, h: 46 };

    var kbTop = promptTopY + promptH;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, cardW - 24, keyH);

    var actY = ui.keyboard.chassis.y + ui.keyboard.chassis.h + gap;
    var actInnerW = cardW - 24;
    var actLeft = Math.round(cx - actInnerW / 2);
    var skipW = Math.round(actInnerW * 0.35);
    var btnGap = 12;
    ui.skipBtn = { x: actLeft, y: actY, w: skipW, h: actH };
    ui.switchModeBtn = { x: actLeft + skipW + btnGap, y: actY, w: actInnerW - skipW - btnGap, h: actH };

    var themeY = actY + actH + gap;
    var themeGap = 12;
    var themeW = Math.floor((actInnerW - themeGap * 2) / 3);
    ui.themeBtns = [];
    for (var i = 0; i < THEMES.length; i++) {
      ui.themeBtns.push({
        index: i,
        x: actLeft + i * (themeW + themeGap),
        y: themeY,
        w: themeW,
        h: themeH
      });
    }

    var cardBottom = themeY + themeH + 18;
    ui.card = { x: cardX, y: cardTop, w: cardW, h: cardBottom - cardTop };

    ui.detailBtn = {
      x: actLeft,
      y: cardBottom + gap,
      w: actInnerW,
      h: ctaH
    };
  }

  return {
    mount: function (nextApp) {
      app = nextApp;
      computeLayout();
    },
    unmount: function () {
      ui.summaryBtns = {};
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

      /* Top brand title row */
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字母盲打键盘', ui.card.x + 6, headerY + (compact ? 18 : 22), 380, compact ? 32 : 36, 24, app.font, '800');
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, '每轮 ' + ROUND_SIZE + ' 词', ui.card.x + ui.card.w - 6, headerY + (compact ? 20 : 24), 180, compact ? 22 : 24, 18, app.font, '600');

      /* Main frosted studio container */
      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 26);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Card top status bar */
      var statY = ui.card.y + 37;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '总分 ' + game.score, ui.card.x + 20, statY, 170, 27, 20, app.font, '800');

      ctx.textAlign = 'center';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, '本轮 ' + game.wordResults.length + ' / ' + ROUND_SIZE, ui.card.x + 266, statY, 148, 23, 18, app.font, '600');

      var sndLabel = '键音 · ' + KEY_SOUNDS[game.soundIndex].label.slice(0, 2);
      drawPillButton(ctx, ui.soundBtn, sndLabel, { radius: 14, fontSize: 20 }, app.font);
      drawPillButton(ctx, ui.modeTopBtn, (game.mode === '26' ? '26 键 ⇄' : '9 键 ⇄'), { active: true, radius: 14, fontSize: 21 }, app.font);

      /* 15-word progress dashes */
      drawProgressDashes(ctx, ui.card.x + 20, ui.card.y + 72, ui.card.w - 40);

      /* Centerpiece word + slots */
      drawWordPromptAndSlots(ctx, cx, promptTopY, ui.card.w, app.font, compact);

      /* Blank 26-key / 9-key keyboard OR completion card */
      if (game.roundComplete) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns, ui.keyboard.chassis.h);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      /* Bottom utility row */
      drawPillButton(ctx, ui.skipBtn, '换个词', { radius: 18, fontSize: compact ? 24 : 26 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', { radius: 18, fontSize: compact ? 24 : 26 }, app.font);

      /* Theme pills */
      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 34,
          fontSize: compact ? 21 : 23
        }, app.font);
      }

      /* Custom Feed-to-Detail entry button */
      drawPillButton(ctx, ui.detailBtn, '开启完整词库 · 4词库 / 3轴体 / 段位卡 →', { primary: true, radius: 20, fontSize: compact ? 23 : 25 }, app.font);

      drawEffects(ctx, app.font);
    }
  };
}
