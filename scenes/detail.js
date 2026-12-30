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
  var topY = 104;
  var promptTopY = 398;

  function computeLayout() {
    if (!app) return;
    var cx = DESIGN_W / 2;
    var sa = app.regions ? app.regions.safeArea : app.box;
    var cardW = Math.min(672, Math.max(588, Math.floor((sa.right - sa.left) - 10)));
    var leftX = Math.round(cx - cardW / 2);

    topY = Math.max(96, Math.round(sa.top + 8));

    /* Top Nav: Back | Title | 26键/9键 toggle */
    ui.backBtn = { x: leftX, y: topY, w: 126, h: 62 };
    ui.modeTopBtn = { x: leftX + cardW - 156, y: topY, w: 156, h: 62 };

    /* 4 Word Pack Tabs */
    var packY = topY + 78;
    var pGap = 10;
    var pW = Math.floor((cardW - pGap * 3) / 4);
    ui.packBtns = [];
    for (var i = 0; i < WORD_PACKS.length; i++) {
      ui.packBtns.push({ index: i, x: leftX + i * (pW + pGap), y: packY, w: pW, h: 60 });
    }

    /* 3 Mechanical Switch Sound Tabs */
    var sndY = packY + 72;
    var sGap = 10;
    var sW = Math.floor((cardW - sGap * 2) / 3);
    ui.soundBtns = [];
    for (var s = 0; s < KEY_SOUNDS.length; s++) {
      ui.soundBtns.push({ index: s, x: leftX + s * (sW + sGap), y: sndY, w: sW, h: 56 });
    }

    /* Main Stage Card */
    var cardTop = sndY + 72;
    promptTopY = cardTop + 88;

    var kbTop = promptTopY + 206;
    ui.keyboard = buildKeyboardLayout(cx, kbTop, cardW - 24);

    /* Action Row: 换个词 | 切换9/26键 | 重开本轮 */
    var actY = ui.keyboard.chassis.y + ui.keyboard.chassis.h + 18;
    var actInnerW = cardW - 24;
    var actLeft = Math.round(cx - actInnerW / 2);
    var aGap = 12;
    var btnW1 = Math.floor((actInnerW - aGap * 2) * 0.28);
    var btnW2 = Math.floor((actInnerW - aGap * 2) * 0.44);
    var btnW3 = actInnerW - aGap * 2 - btnW1 - btnW2;
    ui.skipBtn = { x: actLeft, y: actY, w: btnW1, h: 86 };
    ui.switchModeBtn = { x: actLeft + btnW1 + aGap, y: actY, w: btnW2, h: 86 };
    ui.resetBtn = { x: actLeft + btnW1 + btnW2 + aGap * 2, y: actY, w: btnW3, h: 86 };

    /* 3 Theme Pills */
    var themeY = actY + 86 + 16;
    var tGap = 12;
    var tW = Math.floor((actInnerW - tGap * 2) / 3);
    ui.themeBtns = [];
    for (var t = 0; t < THEMES.length; t++) {
      ui.themeBtns.push({ index: t, x: actLeft + t * (tW + tGap), y: themeY, w: tW, h: 72 });
    }

    ui.card = { x: leftX, y: cardTop, w: cardW, h: (themeY + 72 + 20) - cardTop };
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
      var cx = DESIGN_W / 2;

      drawFullBleedBackground(ctx, app.canvas.width, app.canvas.height);
      app.applyDesignTransform(ctx);

      /* Top Studio Bar */
      drawPillButton(ctx, ui.backBtn, '← 精简页', { radius: 18, fontSize: 22 }, app.font);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '无字盲打 · 完整挑战', cx - 10, topY + 31, 310, 31, 22, app.font, '800');
      drawPillButton(ctx, ui.modeTopBtn, game.mode === '26' ? '26 键 ⇄ 9 键' : '9 键 ⇄ 26 键', { active: true, radius: 18, fontSize: 21 }, app.font);

      /* Word Pack Tabs */
      for (var i = 0; i < ui.packBtns.length; i++) {
        var pb = ui.packBtns[i];
        drawPillButton(ctx, pb, WORD_PACKS[pb.index].label, {
          active: game.packIndex === pb.index,
          radius: 16,
          fontSize: 22
        }, app.font);
      }

      /* Mechanical Sound Tabs */
      for (var s = 0; s < ui.soundBtns.length; s++) {
        var sb = ui.soundBtns[s];
        drawPillButton(ctx, sb, '♪ ' + KEY_SOUNDS[sb.index].label, {
          active: game.soundIndex === sb.index,
          radius: 15,
          fontSize: 21
        }, app.font);
      }

      /* Main Frosted Container */
      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 28);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Score / Cloud Best / Round Counter */
      var statY = ui.card.y + 34;
      var best = app.store ? (game.mode === '9' ? app.store.bestScore9 : app.store.bestScore26) : 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, '总分 ' + game.score + '   ·   最高 ' + best, ui.card.x + 22, statY, 370, 26, 20, app.font, '700');
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textSecondary;
      var accTxt = game.totalKeys > 0 ? ('命中率 ' + Math.round((game.perfectKeys / game.totalKeys) * 100) + '%  ·  ') : '';
      drawFittedText(ctx, accTxt + game.wordResults.length + ' / ' + ROUND_SIZE + ' 词', ui.card.x + ui.card.w - 22, statY, 270, 22, 17, app.font, '600');

      drawProgressDashes(ctx, ui.card.x + 20, ui.card.y + 62, ui.card.w - 40);

      drawWordPromptAndSlots(ctx, cx, promptTopY, ui.card.w, app.font);

      if (game.roundComplete) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      drawPillButton(ctx, ui.skipBtn, '换个词', { radius: 20, fontSize: 24 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', { primary: true, radius: 20, fontSize: 25 }, app.font);
      drawPillButton(ctx, ui.resetBtn, '重来', { radius: 20, fontSize: 24 }, app.font);

      for (var t = 0; t < ui.themeBtns.length; t++) {
        var tb = ui.themeBtns[t];
        drawPillButton(ctx, tb, THEMES[tb.index].label, {
          active: game.themeIndex === tb.index,
          radius: 36,
          fontSize: 23
        }, app.font);
      }

      drawEffects(ctx, app.font);
    }
  };
}
