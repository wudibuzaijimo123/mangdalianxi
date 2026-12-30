import { DESIGN_W, drawFittedText } from '../safe-layout.js';
import { KEY_SOUNDS } from '../audio-bank.js';
import {
  THEMES,
  WORD_PACKS,
  ROUND_SIZE,
  game,
  getTheme,
  setTheme,
  setSound,
  toggleMode,
  selectPack,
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

export function prepareScene() {
  return Promise.resolve();
}

export function createScene() {
  var app = null;
  var ui = {
    backBtn: null,
    modeTopBtn: null,
    packBtns: [],
    soundBtns: [],
    card: null,
    keyboard: null,
    skipBtn: null,
    switchModeBtn: null,
    resetBtn: null,
    themeBtns: [],
    summaryBtns: {}
  };
  var topY = 24;
  var promptTopY = 300;
  var compact = false;

  function computeLayout() {
    if (!app) return;
    var cx = (app.viewW || DESIGN_W) / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var availW = Math.max(360, sa.right - sa.left);
    var availH = Math.max(700, sa.bottom - sa.top);

    var cardW = Math.min(688, Math.max(540, Math.floor(availW - 8)));
    var leftX = Math.round(cx - cardW / 2);

    compact = availH < 1180;
    var navH = compact ? 54 : 60;
    var packH = compact ? 52 : 58;
    var sndH = compact ? 48 : 54;
    var gapSm = compact ? 10 : 12;
    var statusH = compact ? 74 : 84;
    var promptH = compact ? 170 : 198;
    var actH = compact ? 72 : 84;
    var themeH = compact ? 58 : 70;

    var fixedNonKeyH = navH + packH + sndH + statusH + promptH + actH + themeH + gapSm * 6 + 76;
    var roomFor3KeyRows = availH - fixedNonKeyH;
    var keyH = Math.max(66, Math.min(100, Math.floor((roomFor3KeyRows - 22) / 3)));

    var kbProbe = buildKeyboardLayout(cx, 0, cardW - 22, keyH);
    var totalH = navH + gapSm + packH + gapSm + sndH + gapSm + statusH + promptH + kbProbe.chassis.h + gapSm + actH + gapSm + themeH + 18;

    var freeY = Math.max(0, availH - totalH);
    topY = Math.round(sa.top + freeY * 0.5);

    ui.backBtn = { x: leftX, y: topY, w: 124, h: navH };
    ui.modeTopBtn = { x: leftX + cardW - 156, y: topY, w: 156, h: navH };

    var packY = topY + navH + gapSm;
    var pGap = 10;
    var pW = Math.floor((cardW - pGap * 3) / 4);
    ui.packBtns = [];
    for (var i = 0; i < WORD_PACKS.length; i++) {
      ui.packBtns.push({ index: i, x: leftX + i * (pW + pGap), y: packY, w: pW, h: packH });
    }

    var sndY = packY + packH + gapSm;
    var sGap = 10;
    var sW = Math.floor((cardW - sGap * 2) / 3);
    ui.soundBtns = [];
    for (var s = 0; s < KEY_SOUNDS.length; s++) {
      ui.soundBtns.push({ index: s, x: leftX + s * (sW + sGap), y: sndY, w: sW, h: sndH });
    }

    var cardTop = sndY + sndH + gapSm;
    promptTopY = cardTop + statusH;

    var kbTop = promptTopY + promptH;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, cardW - 22, keyH);

    var actY = ui.keyboard.chassis.y + ui.keyboard.chassis.h + gapSm;
    var actInnerW = cardW - 22;
    var actLeft = Math.round(cx - actInnerW / 2);
    var aGap = 12;
    var btnW1 = Math.floor((actInnerW - aGap * 2) * 0.28);
    var btnW2 = Math.floor((actInnerW - aGap * 2) * 0.44);
    var btnW3 = actInnerW - aGap * 2 - btnW1 - btnW2;
    ui.skipBtn = { x: actLeft, y: actY, w: btnW1, h: actH };
    ui.switchModeBtn = { x: actLeft + btnW1 + aGap, y: actY, w: btnW2, h: actH };
    ui.resetBtn = { x: actLeft + btnW1 + btnW2 + aGap * 2, y: actY, w: btnW3, h: actH };

    var themeY = actY + actH + gapSm;
    var tGap = 12;
    var tW = Math.floor((actInnerW - tGap * 2) / 3);
    ui.themeBtns = [];
    for (var t = 0; t < THEMES.length; t++) {
      ui.themeBtns.push({ index: t, x: actLeft + t * (tW + tGap), y: themeY, w: tW, h: themeH });
    }

    ui.card = { x: leftX, y: cardTop, w: cardW, h: (themeY + themeH + 18) - cardTop };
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

      if (hitTest(ui.backBtn, p)) {
        if (typeof dy !== 'undefined' && typeof dy.exitDetail === 'function') dy.exitDetail();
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

      drawPillButton(ctx, ui.backBtn, '← 精简页', { radius: 16, fontSize: 21 }, app.font);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字盲打 · 完整挑战', cx - 10, topY + ui.backBtn.h / 2, 300, compact ? 28 : 31, 20, app.font, '800');
      drawPillButton(ctx, ui.modeTopBtn, game.mode === '26' ? '26 键 ⇄ 9 键' : '9 键 ⇄ 26 键', { active: true, radius: 16, fontSize: 20 }, app.font);

      for (var i = 0; i < ui.packBtns.length; i++) {
        var pb = ui.packBtns[i];
        drawPillButton(ctx, pb, WORD_PACKS[pb.index].label, {
          active: game.packIndex === pb.index,
          radius: 14,
          fontSize: compact ? 20 : 22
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

      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 26);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      var statY = ui.card.y + 32;
      var best = app.store ? (game.mode === '9' ? app.store.bestScore9 : app.store.bestScore26) : 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '总分 ' + game.score + '   ·   最高 ' + best, ui.card.x + 20, statY, 370, compact ? 24 : 26, 19, app.font, '700');
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textSecondary;
      var accTxt = game.totalKeys > 0 ? ('命中率 ' + Math.round((game.perfectKeys / game.totalKeys) * 100) + '%  ·  ') : '';
      drawFittedText(ctx, accTxt + game.wordResults.length + ' / ' + ROUND_SIZE + ' 词', ui.card.x + ui.card.w - 20, statY, 270, compact ? 20 : 22, 16, app.font, '600');

      drawProgressDashes(ctx, ui.card.x + 20, ui.card.y + 58, ui.card.w - 40);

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
      drawPillButton(ctx, ui.resetBtn, '重来', { radius: 18, fontSize: compact ? 22 : 24 }, app.font);

      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 34,
          fontSize: compact ? 21 : 23
        }, app.font);
      }

      drawEffects(ctx, app.font);
    }
  };
}
