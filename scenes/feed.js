import { DESIGN_W, drawFittedText } from '../safe-layout.js?v=13';
import { KEY_SOUNDS } from '../audio-bank.js?v=13';
import {
  THEMES,
  ROUND_SIZE,
  game,
  getTheme,
  getLiveElapsedSec,
  getLiveAccuracy,
  setTheme,
  cycleSound,
  handleVibrationTap,
  handleVibrationPanelPointer,
  drawVibrationPanel,
  isVibrationPanelOpen,
  toggleMode,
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
import { drawHomeModeOverlay, handleHomeModeTap, drawPkLiveBar, drawPkOverlay, handlePkTap } from '../pk-ui.js?v=18';

export function createScene() {
  var app = null;
  var ui = {
    card: null,
    homeBtn: null,
    pkBtn: null,
    boardBtn: null,
    soundBtn: null,
    vibrationBtn: null,
    modeTopBtn: null,
    keyboard: null,
    skipBtn: null,
    switchModeBtn: null,
    themeBtns: [],
    detailBtn: null,
    summaryBtns: {},
    lbBtns: {},
    pkBtns: {},
    homeBtns: {}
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

    var maxCardH = Math.min(availH - headerH - ctaH - gap - 12, 1080);
    if (cardBottom - cardTop > maxCardH) {
      var extra = (cardBottom - cardTop) - maxCardH;
      /* Give generous breathing showcase room at top so tilted blank keycap wallpaper pops right behind header */
      headerY += Math.round(extra * 0.68);
      cardTop = headerY + headerH;
      cardBottom = cardTop + maxCardH;
      ctaY = cardBottom + gap;
    }

    ui.homeBtn = { x: cardX + 2, y: headerY + 2, w: 108, h: headerH - 8 };
    ui.pkBtn = { x: cardX + cardW - 260, y: headerY + 2, w: 128, h: headerH - 8 };
    ui.boardBtn = { x: cardX + cardW - 124, y: headerY + 2, w: 122, h: headerH - 8 };
    ui.card = { x: cardX, y: cardTop, w: cardW, h: cardBottom - cardTop };
    ui.detailBtn = { x: innerLeft, y: ctaY, w: innerW, h: ctaH };

    var optionW = Math.max(98, Math.round(cardW * 0.16));
    var modeW = Math.max(84, Math.round(cardW * 0.14));
    var optionGap = cardW < 620 ? 6 : 8;
    var optionY = cardTop + 14;
    ui.modeTopBtn = { x: cardX + cardW - 16 - modeW, y: optionY, w: modeW, h: 46 };
    ui.vibrationBtn = { x: ui.modeTopBtn.x - optionGap - optionW, y: optionY, w: optionW, h: 46 };
    ui.soundBtn = { x: ui.vibrationBtn.x - optionGap - optionW, y: optionY, w: optionW, h: 46 };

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
    onKeyDown: function (e) {
      if (!app) return false;
      var code = e.code || '';
      var key = e.key || '';

      /* Close leaderboard with Escape */
      if (game.showLeaderboard) {
        if (code === 'Escape') { closeLeaderboard(); return true; }
        return false;
      }

      /* Home screen shortcuts: Enter -> Solo */
      if (game.showHome) {
        if (code === 'Enter' || code === 'Space') { game.showHome = false; return true; }
        return false;
      }

      /* PK overlay keyboard shortcuts (4-digit room code entry, Enter to join/ready, Esc to exit) */
      if (app.pk && app.pk.state.active && app.pk.state.phase !== 'playing') {
        var pk = app.pk;
        if (pk.state.phase === 'countdown') return true;
        if (code === 'Escape') { pk.leavePk(); game.showHome = true; return true; }
        if (pk.state.phase === 'lobby' && !pk.state.roomCode) {
          var dm = code.match(/^(?:Digit|Numpad)(\d)$/);
          if (dm && pk.state.inputCode.length < 4) {
            pk.state.inputCode += dm[1];
            return true;
          }
          if (code === 'Backspace' && pk.state.inputCode.length > 0) {
            pk.state.inputCode = pk.state.inputCode.slice(0, -1);
            return true;
          }
          if ((code === 'Enter' || code === 'NumpadEnter') && pk.state.inputCode.length === 4) {
            pk.joinRoom(pk.state.inputCode);
            return true;
          }
          return false;
        }
        if (pk.state.phase === 'lobby' && pk.state.roomCode && (code === 'Enter' || code === 'Space')) {
          pk.toggleReady();
          return true;
        }
        return false;
      }

      /* Active typing: Solo or Live PK */
      if (game.roundComplete && !(app.pk && app.pk.state.active)) {
        if (code === 'Enter' || code === 'Space') { resetRound(); return true; }
        return false;
      }

      if (code === 'Backspace') {
        pressBackspace(ui.keyboard ? ui.keyboard.backspace : null, app);
        return true;
      }
      if (code === 'Tab' && !(app.pk && app.pk.state.active)) {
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

      if (game.showHome) {
        handleHomeModeTap(p, ui.homeBtns, app);
        return;
      }

      if (app.pk && app.pk.state.active && app.pk.state.phase !== 'playing') {
        handlePkTap(p, ui.pkBtns, app, function () {
          toggleMode(app.audio);
          computeLayout();
        });
        return;
      }

      if (app.pk && app.pk.state.active && hitTest(ui.pkBtns.exitPkBarBtn, p)) {
        app.pk.leavePk();
        return;
      }

      if (hitTest(ui.homeBtn, p)) {
        if (app.pk && app.pk.state.active) app.pk.leavePk();
        game.showHome = true;
        return;
      }
      if (hitTest(ui.pkBtn, p)) {
        if (app.pk) app.pk.openEntry();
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
      if (handleVibrationTap(p, ui.vibrationBtn, app)) {
        return;
      }
      if (hitTest(ui.modeTopBtn, p) || hitTest(ui.switchModeBtn, p)) {
        if (app.pk && app.pk.state.active && app.pk.state.phase === 'playing') return;
        toggleMode(app.audio);
        computeLayout();
        return;
      }
      if (hitTest(ui.skipBtn, p)) {
        if (app.pk && app.pk.state.active && app.pk.state.phase === 'playing') return;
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

      /* Top bar: ← 模式 | 标题 | 双人 PK | 排行榜 (subtle drop shadow over vibrant keycap banner) */
      ctx.textBaseline = 'middle';
      var inLivePk = app.pk && app.pk.state.active && app.pk.state.phase === 'playing';
      drawPillButton(ctx, ui.homeBtn, '← 模式', { radius: 14, fontSize: 19 }, app.font);
      ctx.save();
      ctx.shadowColor = theme.id === 'ivory' ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 10;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, inLivePk ? ('PK 房' + app.pk.state.roomCode) : '无字母盲打键盘', ui.homeBtn.x + ui.homeBtn.w + 12, headerY + (compact ? 21 : 24), 224, compact ? 25 : 28, 18, app.font, '900');
      ctx.restore();
      drawPillButton(ctx, ui.pkBtn, inLivePk ? 'PK中' : '双人 PK', { primary: true, radius: 14, fontSize: 20 }, app.font);
      drawPillButton(ctx, ui.boardBtn, '排行榜', { active: true, radius: 14, fontSize: 20 }, app.font);

      /* Full-screen frosted studio container */
      fillRoundRect(ctx, ui.card.x, ui.card.y, ui.card.w, ui.card.h, 24);
      ctx.fillStyle = theme.cardBg;
      ctx.fill();
      ctx.strokeStyle = theme.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* Fit the three stats into the space left of the keyboard controls. */
      var statX = ui.card.x + 16;
      var statY = ui.card.y + 37;
      var statsW = ui.soundBtn.x - statX - 8;
      var timeW = Math.round(statsW * 0.31);
      var accuracyW = Math.round(statsW * 0.43);
      var progressW = statsW - timeW - accuracyW;
      var sec = getLiveElapsedSec();
      var acc = getLiveAccuracy();
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accent;
      drawFittedText(ctx, sec.toFixed(1) + 's', statX, statY, timeW - 6, 27, 15, app.font, '800');

      ctx.fillStyle = acc >= 85 ? theme.perfect : acc >= 60 ? theme.near : theme.miss;
      drawFittedText(ctx, '准率 ' + acc + '%', statX + timeW, statY, accuracyW - 4, 24, 16, app.font, '700');

      ctx.textAlign = 'center';
      ctx.fillStyle = theme.textSecondary;
      drawFittedText(ctx, game.wordResults.length + '/' + ROUND_SIZE, statX + statsW - progressW / 2, statY, progressW - 4, 22, 16, app.font, '600');

      var sndLabel = '键音·' + KEY_SOUNDS[game.soundIndex].label.slice(0, 2);
      drawPillButton(ctx, ui.soundBtn, sndLabel, { radius: 14, fontSize: 19 }, app.font);
      drawVibrationButton(ctx, ui.vibrationBtn, app.font);
      drawPillButton(ctx, ui.modeTopBtn, (game.mode === '26' ? '26 键 ⇄' : '9 键 ⇄'), { active: true, radius: 14, fontSize: 20 }, app.font);

      drawProgressDashes(ctx, ui.card.x + 18, ui.card.y + 72, ui.card.w - 36);

      /* Live VS Dual-Progress Bar when inside an active PK match */
      var pkActivePlaying = app.pk && app.pk.state.active && app.pk.state.phase === 'playing';
      ui.pkBtns = {};
      var effectivePromptY = promptTopY;
      if (pkActivePlaying) {
        var barH = drawPkLiveBar(ctx, ui.card.x + 14, ui.card.y + 86, ui.card.w - 28, app, ui.pkBtns);
        var minPromptTop = ui.card.y + 86 + barH + 10;
        if (effectivePromptY < minPromptTop) effectivePromptY = minPromptTop;
      }
      drawWordPromptAndSlots(ctx, cx, effectivePromptY, ui.card.w, app.font, compact || pkActivePlaying);

      if (game.roundComplete && !(app.pk && app.pk.state.active)) {
        ui.summaryBtns = {};
        drawCompletionCard(ctx, cx, ui.keyboard.chassis.y, ui.keyboard.chassis.w, app.font, ui.summaryBtns, ui.keyboard.chassis.h);
      } else {
        ui.summaryBtns = {};
        drawKeyboard(ctx, ui.keyboard, app.font);
      }

      drawPillButton(ctx, ui.skipBtn, pkActivePlaying ? 'PK同题中' : '换个词', { radius: 18, fontSize: compact ? 23 : 25 }, app.font);
      drawPillButton(ctx, ui.switchModeBtn, pkActivePlaying ? ('锁定 ' + (game.mode === '9' ? '9 键' : '26 键') + ' PK') : (game.mode === '26' ? '切换 9 键 →' : '切换 26 键 →'), { radius: 18, fontSize: compact ? 23 : 25 }, app.font);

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

      if (app.pk && app.pk.state.active && app.pk.state.phase !== 'playing') {
        ui.pkBtns = {};
        drawPkOverlay(ctx, app, ui.pkBtns);
      }
      if (game.showHome && !(app.pk && app.pk.state.active)) {
        ui.homeBtns = {};
        drawHomeModeOverlay(ctx, app, ui.homeBtns);
      }
      if (game.showLeaderboard) {
        ui.lbBtns = {};
        drawLeaderboardOverlay(ctx, app, ui.lbBtns);
      }
      if (isVibrationPanelOpen() && game.vibration === 'on' && !game.showLeaderboard &&
          !(app.pk && app.pk.state.active && app.pk.state.phase !== 'playing')) {
        var homeShown = game.showHome && !(app.pk && app.pk.state.active);
        // On home the popover sits above the hero title so it never blocks the mode/theme cards.
        var vibAnchor = homeShown
          ? { x: ((app.viewW || 720) - 440) / 2, y: (app.box ? app.box.top : 20), w: 440, h: 0 }
          : ui.vibrationBtn;
        drawVibrationPanel(ctx, app, vibAnchor);
      }
      if (app.syncHapticTargets) app.syncHapticTargets(ui);
    }
  };
}
