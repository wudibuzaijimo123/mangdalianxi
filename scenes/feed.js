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
  var headerY = 172;
  var promptTopY = 342;

  function computeLayout() {
    if (!app) return;
    var cx = DESIGN_W / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var cardW = Math.min(668, Math.max(580, Math.floor((sa.right - sa.left) - 12)));
    var cardX = Math.round(cx - cardW / 2);

    headerY = Math.max(152, Math.round(sa.top + 8));
    var cardTop = headerY + 56;
    promptTopY = cardTop + 106;

    /* Status bar tap targets inside top of main card */
    ui.soundBtn = { x: cardX + cardW - 296, y: cardTop + 14, w: 146, h: 48 };
    ui.modeTopBtn = { x: cardX + cardW - 140, y: cardTop + 14, w: 122, h: 48 };

    /* Keyboard chassis (26-key or 9-key) */
    var kbTop = promptTopY + 206;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, cardW - 28);

    /* Action Row: 换个词 | 切换 9 键 → */
    var actY = ui.keyboard.chassis.y + ui.keyboard.chassis.h + 18;
    var actInnerW = cardW - 28;
    var actLeft = Math.round(cx - actInnerW / 2);
    var skipW = Math.round(actInnerW * 0.36);
    var gap = 14;
    ui.skipBtn = { x: actLeft, y: actY, w: skipW, h: 88 };
    ui.switchModeBtn = { x: actLeft + skipW + gap, y: actY, w: actInnerW - skipW - gap, h: 88 };

    /* 3 Theme switcher pills: 象牙白 | 石墨灰 | 冰川蓝 */
    var themeY = actY + 88 + 14;
    var themeGap = 12;
    var themeW = Math.floor((actInnerW - themeGap * 2) / 3);
    ui.themeBtns = [];
    for (var i = 0; i < THEMES.length; i++) {
      ui.themeBtns.push({
        index: i,
        x: actLeft + i * (themeW + themeGap),
        y: themeY,
        w: themeW,
        h: 72
      });
    }

    var cardBottom = themeY + 72 + 20;
    ui.card = { x: cardX, y: cardTop, w: cardW, h: cardBottom - cardTop };

    /* Custom Feed-to-Detail entry CTA cleanly below card */
    ui.detailBtn = {
      x: actLeft,
      y: cardBottom + 16,
      w: actInnerW,
      h: 88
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
      var cx = DESIGN_W / 2;

      drawFullBleedBackground(ctx, app.canvas.width, app.canvas.height);
      app.applyDesignTransform(ctx);

      /* Top brand title row */
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字母盲打键盘', ui.card.x + 6, headerY + 20, 380, 36, 26, app.font, '800');
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, '每轮 ' + ROUND_SIZE + ' 词', ui.card.x + ui.card.w - 6, headerY + 22, 180, 24, 18, app.font, '600');

      /* Main frosted studio container */
      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 28);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Card top status bar: 总分 | 本轮 | 键音 | 26键/9键 */
      var statY = ui.card.y + 38;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '总分 ' + game.score, ui.card.x + 22, statY, 170, 28, 20, app.font, '800');

      ctx.textAlign = 'center';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, '本轮 ' + game.wordResults.length + ' / ' + ROUND_SIZE, ui.card.x + 266, statY, 150, 24, 18, app.font, '600');

      var sndLabel = '键音 · ' + KEY_SOUNDS[game.soundIndex].label.slice(0, 2);
      drawPillButton(ctx, ui.soundBtn, sndLabel, { radius: 14, fontSize: 20 }, app.font);
      drawPillButton(ctx, ui.modeTopBtn, (game.mode === '26' ? '26 键 ⇄' : '9 键 ⇄'), { active: true, radius: 14, fontSize: 21 }, app.font);

      /* 15-word progress dashes */
      drawProgressDashes(ctx, ui.card.x + 20, ui.card.y + 78, ui.card.w - 40);

      /* Centerpiece Chinese word + pinyin/T9 slots */
      drawWordPromptAndSlots(ctx, cx, promptTopY, ui.card.w, app.font);

      /* Blank 26-key or 9-key keyboard OR round completion card */
      if (game.roundComplete) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      /* Bottom utility row */
      drawPillButton(ctx, ui.skipBtn, '换个词', { radius: 20, fontSize: 26 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', { radius: 20, fontSize: 26 }, app.font);

      /* Theme pills */
      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 36,
          fontSize: 23
        }, app.font);
      }

      /* Custom Feed-to-Detail entry button */
      drawPillButton(ctx, ui.detailBtn, '开启完整词库 · 4词库 / 3轴体 / 段位卡 →', { primary: true, radius: 22, fontSize: 25 }, app.font);

      drawEffects(ctx, app.font);
    }
  };
}
