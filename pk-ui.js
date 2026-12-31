import { DESIGN_W, drawFittedText } from './safe-layout.js?v=13';
import {
  THEMES,
  ROUND_SIZE,
  game,
  getTheme,
  setTheme,
  handleVibrationTap,
  vibrateStrengthAdjustable,
  vibrateKey,
  getLiveElapsedSec,
  getLiveAccuracy,
  computeRoundStats,
  openLeaderboard,
  fillRoundRect,
  hitTest,
  drawFullBleedBackground,
  drawPillButton,
  drawVibrationButton
} from './blind-keyboard.js?v=16';

export function drawHomeModeOverlay(ctx, app, out) {
  var theme = getTheme();
  var vw = app.viewW || DESIGN_W;
  var sa = app.regions ? app.regions.safeArea : app.box;
  var cx = vw / 2;

  /* Crisp full-bleed opaque themed studio background (zero bleed-through from gameplay layer) */
  drawFullBleedBackground(ctx, app.canvas.width, app.canvas.height);
  app.applyDesignTransform(ctx);

  var availH = Math.max(580, sa.bottom - sa.top);
  var cardW = Math.min(vw - 36, 650);
  var leftX = Math.round(cx - cardW / 2);
  var compact = availH < 1040;
  var cH = compact ? 154 : 168;
  var totalH = (compact ? 174 : 196) + cH * 2 + 20 + 22 + 88 + 18 + 60;
  var topY = Math.round(sa.top + Math.max(10, (availH - totalH) * 0.44));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /* Hero pill badge */
  fillRoundRect(ctx, cx - 122, topY, 244, 42, 21);
  ctx.fillStyle = theme.pillActiveBg;
  ctx.fill();
  ctx.strokeStyle = theme.pillActiveBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.pillActiveText;
  drawFittedText(ctx, '26键 · 9键 · 120词随机', cx, topY + 22, 224, 19, 15, app.font, '700');

  ctx.save();
  ctx.shadowColor = theme.id === 'ivory' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '无字母盲打键盘', cx, topY + (compact ? 84 : 94), cardW, compact ? 48 : 54, 34, app.font, '900');
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, '真实手机键盘等比例缩放 · 拼手速与准确率', cx, topY + (compact ? 132 : 144), cardW, 22, 16, app.font, '600');
  ctx.restore();

  /* Mode Card 1: 单机模式 */
  var c1Y = topY + (compact ? 174 : 196);
  var soloRect = { x: leftX, y: c1Y, w: cardW, h: cH };
  fillRoundRect(ctx, soloRect.x, soloRect.y, soloRect.w, soloRect.h, 26);
  ctx.fillStyle = theme.cardBg;
  ctx.fill();
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '单机模式', soloRect.x + 28, soloRect.y + 48, cardW - 180, 34, 24, app.font, '800');
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, '自己随时练手 · 每轮随机 15 词 · 计时与准确率', soloRect.x + 28, soloRect.y + 92, cardW - 56, 20, 15, app.font, '500');
  ctx.fillStyle = theme.textMuted;
  drawFittedText(ctx, '完赛成绩自动保存至个人本地排行榜', soloRect.x + 28, soloRect.y + 124, cardW - 56, 18, 14, app.font, '500');

  var soloTag = { x: soloRect.x + soloRect.w - 132, y: soloRect.y + 24, w: 106, h: 46 };
  drawPillButton(ctx, soloTag, '开始 →', { active: true, radius: 14, fontSize: 20 }, app.font);

  /* Mode Card 2: 双人实时 PK */
  var c2Y = c1Y + cH + 20;
  var pkRect = { x: leftX, y: c2Y, w: cardW, h: cH };
  fillRoundRect(ctx, pkRect.x, pkRect.y, pkRect.w, pkRect.h, 26);
  var g = ctx.createLinearGradient(pkRect.x, pkRect.y, pkRect.x + pkRect.w, pkRect.y + pkRect.h);
  g.addColorStop(0, theme.id === 'ivory' ? 'rgba(42, 52, 71, 0.84)' : theme.id === 'glacier' ? 'rgba(19, 55, 88, 0.78)' : 'rgba(53, 34, 95, 0.76)');
  g.addColorStop(1, theme.id === 'ivory' ? 'rgba(26, 34, 48, 0.88)' : theme.id === 'glacier' ? 'rgba(11, 34, 57, 0.82)' : 'rgba(30, 20, 60, 0.80)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8F5FF';
  drawFittedText(ctx, '双人实时 PK', pkRect.x + 28, pkRect.y + 48, cardW - 180, 34, 24, app.font, '800');
  ctx.fillStyle = '#D8CEF0';
  drawFittedText(ctx, '双方同打 15 词 · 开局前可选 26键 / 9键 / 随机', pkRect.x + 28, pkRect.y + 92, cardW - 56, 20, 15, app.font, '500');
  ctx.fillStyle = theme.accent;
  drawFittedText(ctx, '双方均准备后同步倒计时 · 按准确率+速度算分', pkRect.x + 28, pkRect.y + 124, cardW - 56, 18, 14, app.font, '600');

  var pkTag = { x: pkRect.x + pkRect.w - 132, y: pkRect.y + 24, w: 106, h: 46 };
  drawPillButton(ctx, pkTag, '开战 →', { primary: true, radius: 14, fontSize: 20 }, app.font);

  var thGap = 10;
  var thW = Math.floor((cardW - thGap * 2) / 3);
  var vibrationRect = { x: leftX, y: c2Y + cH + 22, w: thW, h: 88 };
  var lbRect = { x: leftX + thW + thGap, y: vibrationRect.y, w: cardW - thW - thGap, h: vibrationRect.h };
  drawVibrationButton(ctx, vibrationRect, app.font, vibrateStrengthAdjustable(app));
  drawPillButton(ctx, lbRect, '个人本地排行榜（用时 · 准确率）', { radius: 20, fontSize: 22 }, app.font);

  /* Theme selector strip cleanly at bottom */
  var thY = lbRect.y + lbRect.h + 18;
  var themeBtns = [];
  for (var t = 0; t < THEMES.length; t++) {
    var tr = { index: t, x: leftX + t * (thW + thGap), y: thY, w: thW, h: 58 };
    drawPillButton(ctx, tr, THEMES[t].label, { active: game.themeIndex === t, radius: 29, fontSize: 21 }, app.font);
    themeBtns.push(tr);
  }

  if (out) {
    out.soloRect = soloRect;
    out.pkRect = pkRect;
    out.vibrationRect = vibrationRect;
    out.lbRect = lbRect;
    out.themeBtns = themeBtns;
  }
}

export function handleHomeModeTap(p, out, app) {
  if (!p || !out) return true;
  if (hitTest(out.soloRect, p)) {
    game.showHome = false;
    return true;
  }
  if (hitTest(out.pkRect, p)) {
    game.showHome = false;
    if (app && app.pk) app.pk.openEntry();
    return true;
  }
  if (handleVibrationTap(p, out.vibrationRect, app)) {
    return true;
  }
  if (hitTest(out.lbRect, p)) {
    openLeaderboard();
    return true;
  }
  if (out.themeBtns) {
    for (var i = 0; i < out.themeBtns.length; i++) {
      if (hitTest(out.themeBtns[i], p)) {
        setTheme(out.themeBtns[i].index);
        return true;
      }
    }
  }
  return true;
}

export function drawPkLiveBar(ctx, x, y, w, app, out) {
  var pk = app && app.pk ? app.pk.state : null;
  if (!pk || !pk.active || (pk.phase !== 'playing' && pk.phase !== 'finished')) return 0;
  var theme = getTheme();
  var h = 76;

  fillRoundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = theme.id === 'ivory' ? 'rgba(26, 34, 48, 0.06)' : 'rgba(11, 7, 24, 0.56)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  var live = computeRoundStats();
  var myWords = game.wordResults.length;
  var myScore = pk.me.finished ? pk.me.pkScore : live.pkScore;
  var myAcc = pk.me.finished ? pk.me.accuracy : getLiveAccuracy();

  var oppWords = pk.opp.wordsDone || 0;
  var oppScore = pk.opp.pkScore || 0;
  var oppAcc = pk.opp.accuracy || 100;

  var exitW = 76;
  var barAreaW = w - exitW - 28;
  var halfW = Math.floor((barAreaW - 14) / 2);

  /* My progress bar (left) */
  var lx = x + 12;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.perfect;
  drawFittedText(ctx, '我 ' + myWords + '/' + ROUND_SIZE + ' · ' + myAcc + '% · ' + myScore + '分', lx, y + 24, halfW, 18, 13, app.font, '700');
  fillRoundRect(ctx, lx, y + 46, halfW, 14, 7);
  ctx.fillStyle = theme.slotEmpty;
  ctx.fill();
  var myFill = Math.max(8, Math.round(halfW * (myWords / ROUND_SIZE)));
  fillRoundRect(ctx, lx, y + 46, myFill, 14, 7);
  ctx.fillStyle = theme.perfect;
  ctx.fill();

  /* Opponent progress bar (right) */
  var rx = lx + halfW + 14;
  ctx.fillStyle = '#38BDF8';
  var oppTxt = '对手 ' + oppWords + '/' + ROUND_SIZE + ' · ' + oppAcc + '% · ' + oppScore + '分' + (pk.opp.finished ? ' ✓' : '');
  drawFittedText(ctx, oppTxt, rx, y + 24, halfW, 18, 13, app.font, '700');
  fillRoundRect(ctx, rx, y + 46, halfW, 14, 7);
  ctx.fillStyle = theme.slotEmpty;
  ctx.fill();
  var oppFill = Math.max(8, Math.round(halfW * (oppWords / ROUND_SIZE)));
  fillRoundRect(ctx, rx, y + 46, oppFill, 14, 7);
  ctx.fillStyle = '#38BDF8';
  ctx.fill();

  /* Compact Exit PK button */
  var exitBtn = { x: x + w - exitW - 8, y: y + 14, w: exitW, h: 48 };
  drawPillButton(ctx, exitBtn, '退PK', { radius: 12, fontSize: 17 }, app.font);
  if (out) out.exitPkBarBtn = exitBtn;
  return h;
}

export function drawPkOverlay(ctx, app, out) {
  var pk = app && app.pk ? app.pk.state : null;
  if (!pk || !pk.active) return;
  if (pk.phase === 'playing') return;

  var theme = getTheme();
  var vw = app.viewW || DESIGN_W;
  var vh = app.viewH || 1280;
  var sa = app.regions ? app.regions.safeArea : app.box;
  var cx = vw / 2;

  /* Dim backdrop */
  ctx.save();
  ctx.fillStyle = theme.id === 'ivory' ? 'rgba(26, 33, 46, 0.58)' : 'rgba(5, 3, 14, 0.80)';
  ctx.fillRect(-100, -100, vw + 200, vh + 200);
  ctx.restore();

  /* ---- COUNTDOWN OVERLAY ---- */
  if (pk.phase === 'countdown') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var cy = sa.top + (sa.bottom - sa.top) * 0.45;
    fillRoundRect(ctx, cx - 260, cy - 150, 520, 300, 32);
    ctx.fillStyle = theme.id === 'ivory' ? '#FAF7F0' : '#181030';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.font = '900 128px ' + app.font;
    ctx.fillText(String(Math.max(1, pk.countdownNum)), cx, cy - 18);

    ctx.fillStyle = theme.textPrimary;
    var rolledTxt = pk.myModePref === 'random'
      ? ('随机分配：' + (pk.me.mode === '9' ? '9 键' : '26 键') + ' · 同题 15 词')
      : ('同题 15 词已同步 · 准备盲打！');
    drawFittedText(ctx, rolledTxt, cx, cy + 86, 480, 26, 18, app.font, '700');
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(ctx, '房间 ' + pk.roomCode + ' · 按准确率 + 速度综合得分', cx, cy + 122, 460, 20, 15, app.font, '500');
    return;
  }

  var availH = Math.max(580, sa.bottom - sa.top);
  var panelW = Math.min(vw - 24, 676);
  /* Tight, well-balanced card height matching each PK state (no giant empty dark void) */
  var desiredH = pk.phase === 'finished' ? 760 : (!pk.roomCode ? 820 : 810);
  var panelH = Math.min(availH - 24, desiredH);
  var px = Math.round(cx - panelW / 2);
  var py = Math.round(sa.top + (availH - panelH) / 2);

  fillRoundRect(ctx, px, py, panelW, panelH, 28);
  ctx.fillStyle = theme.id === 'ivory' ? '#FAF7F0' : (theme.id === 'glacier' ? '#0A1C30' : '#140E27');
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'middle';

  /* ---- PK FINISHED COMPARISON CARD ---- */
  if (pk.phase === 'finished') {
    var bothDone = pk.me.finished && pk.opp.finished;
    var winTitle = '等待对手冲刺中...';
    var winCol = theme.accent;
    if (bothDone) {
      if (pk.me.pkScore > pk.opp.pkScore) {
        winTitle = '🏆 恭喜获胜！';
        winCol = theme.perfect;
      } else if (pk.me.pkScore < pk.opp.pkScore) {
        winTitle = '遗憾惜败，再来一局！';
        winCol = theme.miss;
      } else {
        winTitle = '🤝 势均力敌 · 平局！';
        winCol = theme.accent;
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = winCol;
    drawFittedText(ctx, winTitle, cx, py + 58, panelW - 60, 40, 26, app.font, '800');
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(
      ctx,
      bothDone
        ? '房间 ' + pk.roomCode + ' · 同题 15 词最终战果（准确率+速度综合分）'
        : '对手正在冲刺：已完成 ' + (pk.opp.wordsDone || 0) + ' / ' + ROUND_SIZE + ' 词 · 准率 ' + (pk.opp.accuracy || 100) + '%',
      cx,
      py + 104,
      panelW - 48,
      20,
      15,
      app.font,
      '600'
    );

    /* Side-by-side player score cards */
    var colGap = 14;
    var colW = Math.floor((panelW - 56 - colGap) / 2);
    var colY = py + 136;
    var colH = Math.min(430, panelH - 290);
    var players = [
      { label: '我方 (' + (pk.me.mode === '9' ? '9键' : '26键') + ')', data: pk.me, color: theme.perfect, isWinner: bothDone && pk.me.pkScore >= pk.opp.pkScore },
      { label: '对手 (' + (pk.opp.mode === '9' ? '9键' : '26键') + ')', data: pk.opp, color: '#38BDF8', isWinner: bothDone && pk.opp.pkScore >= pk.me.pkScore }
    ];

    for (var pIdx = 0; pIdx < 2; pIdx++) {
      var pl = players[pIdx];
      var cxCard = px + 28 + pIdx * (colW + colGap);
      fillRoundRect(ctx, cxCard, colY, colW, colH, 20);
      ctx.fillStyle = pl.isWinner ? theme.slotActive : theme.pillBg;
      ctx.fill();
      ctx.strokeStyle = pl.isWinner ? theme.accent : theme.cardBorder;
      ctx.lineWidth = pl.isWinner ? 2.2 : 1.4;
      ctx.stroke();

      var midX = cxCard + colW / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = pl.color;
      drawFittedText(ctx, pl.label, midX, colY + 34, colW - 20, 24, 18, app.font, '700');

      var scoreStr = (pIdx === 1 && !pk.opp.finished) ? (pl.data.pkScore || 0) + ' ...' : String(pl.data.pkScore || 0);
      ctx.fillStyle = theme.textPrimary;
      drawFittedText(ctx, scoreStr, midX, colY + 92, colW - 20, 48, 30, app.font, '900');
      ctx.fillStyle = theme.textMuted;
      drawFittedText(ctx, '综合得分', midX, colY + 128, colW - 20, 19, 15, app.font, '600');

      var rows = [
        ['本轮用时', (pIdx === 1 && !pk.opp.finished) ? '进行中' : ((pl.data.durationSec || 0).toFixed(1) + 's')],
        ['精准准确率', (pl.data.accuracy || 0) + '%'],
        ['平均手速', (pl.data.kps || 0) + ' 键/秒'],
        ['完成词数', (pl.data.wordsDone || 0) + ' / ' + ROUND_SIZE]
      ];
      var rStartY = colY + 168;
      var rStep = Math.floor((colH - 184) / 4);
      for (var r = 0; r < rows.length; r++) {
        var ry = rStartY + r * rStep;
        ctx.textAlign = 'left';
        ctx.fillStyle = theme.textSecondary;
        drawFittedText(ctx, rows[r][0], cxCard + 18, ry, colW * 0.5, 19, 14, app.font, '500');
        ctx.textAlign = 'right';
        ctx.fillStyle = theme.textPrimary;
        drawFittedText(ctx, rows[r][1], cxCard + colW - 18, ry, colW * 0.48, 21, 15, app.font, '700');
      }
    }

    /* Scoring formula footnote */
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textMuted;
    drawFittedText(ctx, '计分规则：准确率分(最高10000) + 速度加分(最高5000 × 准率权重)', cx, colY + colH + 30, panelW - 44, 18, 13, app.font, '500');

    /* Bottom buttons: 再来一局 | 本地榜单 | 退出PK */
    var bH = 68;
    var bY = py + panelH - bH - 22;
    var bGap = 10;
    var bW1 = Math.floor((panelW - 56 - bGap * 2) * 0.44);
    var bW2 = Math.floor((panelW - 56 - bGap * 2) * 0.30);
    var bW3 = panelW - 56 - bGap * 2 - bW1 - bW2;
    var rematchBtn = { x: px + 28, y: bY, w: bW1, h: bH };
    var lbBtn = { x: px + 28 + bW1 + bGap, y: bY, w: bW2, h: bH };
    var exitBtn = { x: px + 28 + bW1 + bW2 + bGap * 2, y: bY, w: bW3, h: bH };
    drawPillButton(ctx, rematchBtn, '再来一局(新词)', { primary: true, radius: 18, fontSize: 22 }, app.font);
    drawPillButton(ctx, lbBtn, '本地榜', { radius: 18, fontSize: 21 }, app.font);
    drawPillButton(ctx, exitBtn, '退出PK', { radius: 18, fontSize: 21 }, app.font);

    if (out) {
      out.rematchBtn = rematchBtn;
      out.lbBtn = lbBtn;
      out.leaveBtn = exitBtn;
    }
    return;
  }

  /* ---- LOBBY HEADER ---- */
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '双人实时 PK', px + 26, py + 44, panelW - 150, 34, 24, app.font, '800');
  var closeBtn = { x: px + panelW - 118, y: py + 20, w: 94, h: 48 };
  drawPillButton(ctx, closeBtn, '退出', { radius: 14, fontSize: 21 }, app.font);
  if (out) out.leaveBtn = closeBtn;

  /* ---- LOBBY STATE A: NO ROOM YET (CREATE OR JOIN) ---- */
  if (!pk.roomCode) {
    /* Rule card */
    var infoY = py + 84;
    fillRoundRect(ctx, px + 24, infoY, panelW - 48, 72, 16);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(ctx, '双方盲打完全相同的 15 个词 · 实时互看进度条', cx, infoY + 24, panelW - 72, 21, 15, app.font, '600');
    ctx.fillStyle = theme.accent;
    drawFittedText(ctx, '按「准确率 + 耗时速度」综合得分决出胜负', cx, infoY + 52, panelW - 72, 20, 15, app.font, '700');

    /* Create Room Primary CTA */
    var createBtn = { x: px + 24, y: infoY + 88, w: panelW - 48, h: 76 };
    drawPillButton(ctx, createBtn, '创建 PK 房间（生成 4 位房号）', { primary: true, radius: 20, fontSize: 24 }, app.font);

    /* Divider */
    var divY = createBtn.y + 102;
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textMuted;
    drawFittedText(ctx, '— 或输入好友的 4 位房间号加入 —', cx, divY, panelW - 48, 20, 15, app.font, '500');

    /* 4 Digit Slots */
    var boxY = divY + 24;
    var boxW = 84, boxH = 68, boxGap = 14;
    var boxesW = boxW * 4 + boxGap * 3;
    var bx0 = Math.round(cx - boxesW / 2);
    for (var d = 0; d < 4; d++) {
      var bx = bx0 + d * (boxW + boxGap);
      var ch = pk.inputCode[d] || '';
      fillRoundRect(ctx, bx, boxY, boxW, boxH, 16);
      ctx.fillStyle = ch ? theme.slotActive : theme.slotEmpty;
      ctx.fill();
      ctx.strokeStyle = d === pk.inputCode.length ? theme.accent : theme.slotBorder;
      ctx.lineWidth = d === pk.inputCode.length ? 2.2 : 1.4;
      ctx.stroke();
      if (ch) {
        ctx.fillStyle = theme.textPrimary;
        ctx.font = '800 36px ' + app.font;
        ctx.fillText(ch, bx + boxW / 2, boxY + boxH / 2 + 2);
      }
    }

    /* Compact 3x4 Numeric Keypad */
    var padTop = boxY + boxH + 18;
    var joinH = 68;
    var padAvailH = Math.max(210, (py + panelH - joinH - 28) - padTop);
    var pGap = 10;
    var pRowH = Math.min(64, Math.floor((padAvailH - pGap * 3) / 4));
    var pColW = Math.floor((panelW - 48 - pGap * 2) / 3);
    var padLabels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '删'];
    var padBtns = [];
    for (var idx = 0; idx < 12; idx++) {
      var r = Math.floor(idx / 3);
      var c = idx % 3;
      var rect = { x: px + 24 + c * (pColW + pGap), y: padTop + r * (pRowH + pGap), w: pColW, h: pRowH, val: padLabels[idx] };
      drawPillButton(ctx, rect, padLabels[idx], { radius: 14, fontSize: 24 }, app.font);
      padBtns.push(rect);
    }

    var joinBtn = { x: px + 24, y: py + panelH - joinH - 18, w: panelW - 48, h: joinH };
    drawPillButton(ctx, joinBtn, pk.inputCode.length === 4 ? ('加入房间 ' + pk.inputCode + ' →') : '输入 4 位房间号加入', {
      active: pk.inputCode.length === 4,
      primary: pk.inputCode.length === 4,
      radius: 18,
      fontSize: 24
    }, app.font);

    if (out) {
      out.createBtn = createBtn;
      out.padBtns = padBtns;
      out.joinBtn = joinBtn;
    }
    return;
  }

  /* ---- LOBBY STATE B: INSIDE ROOM WAITING FOR OPPONENT & READY ---- */
  var statusLabel = pk.netStatus === 'connected' ? '🟢 专属高速服务器在线'
    : pk.netStatus === 'connecting' ? '🟡 正在连接专属高速服务器...'
    : pk.netStatus === 'reconnecting' ? '🟡 网络重连中...' : '🔴 连接异常';

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, statusLabel, cx, py + 92, panelW - 48, 21, 16, app.font, '600');

  /* Big Room Code Showcase */
  var codeBoxY = py + 118;
  fillRoundRect(ctx, px + 26, codeBoxY, panelW - 52, 132, 22);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, 'PK 房间号（发给好友输入或点链接加入）', cx, codeBoxY + 30, panelW - 72, 20, 15, app.font, '500');
  ctx.fillStyle = theme.accent;
  ctx.font = '900 58px ' + app.font;
  ctx.fillText(pk.roomCode.split('').join(' '), cx, codeBoxY + 86);

  /* Copy invite link button */
  var copyBtn = { x: px + 26, y: codeBoxY + 148, w: panelW - 52, h: 66 };
  drawPillButton(ctx, copyBtn, pk.copiedNotice > 0 ? '✓ 已复制！快发微信给好友' : '一键复制邀请链接（发微信好友）', {
    active: true,
    radius: 18,
    fontSize: 22
  }, app.font);

  /* Two player readiness cards */
  var pCardY = copyBtn.y + 80;
  var pGap2 = 14;
  var pCardW = Math.floor((panelW - 52 - pGap2) / 2);
  var pCardH = 140;

  var myModeLabel = pk.myModePref === 'random' ? '已选：随机输入法' : (pk.myModePref === '9' ? '已选：9 键' : '已选：26 键');
  var oppModeLabel = pk.oppModePref === 'random' ? '已选：随机输入法' : (pk.oppModePref === '9' ? '已选：9 键' : '已选：26 键');

  /* Me card */
  fillRoundRect(ctx, px + 26, pCardY, pCardW, pCardH, 20);
  ctx.fillStyle = pk.myReady ? theme.slotActive : theme.pillBg;
  ctx.fill();
  ctx.strokeStyle = pk.myReady ? theme.perfect : theme.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '我方' + (pk.isHost ? '（房主）' : ''), px + 26 + pCardW / 2, pCardY + 36, pCardW - 20, 24, 18, app.font, '700');
  ctx.fillStyle = theme.accent;
  drawFittedText(ctx, myModeLabel, px + 26 + pCardW / 2, pCardY + 72, pCardW - 18, 19, 14, app.font, '600');
  ctx.fillStyle = pk.myReady ? theme.perfect : theme.near;
  drawFittedText(ctx, pk.myReady ? '✓ 已准备' : '点击下方准备', px + 26 + pCardW / 2, pCardY + 108, pCardW - 20, 22, 16, app.font, '700');

  /* Opponent card */
  var oxCard = px + 26 + pCardW + pGap2;
  fillRoundRect(ctx, oxCard, pCardY, pCardW, pCardH, 20);
  ctx.fillStyle = (pk.oppJoined && pk.oppReady) ? theme.slotActive : theme.pillBg;
  ctx.fill();
  ctx.strokeStyle = (pk.oppJoined && pk.oppReady) ? '#38BDF8' : theme.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '对手', oxCard + pCardW / 2, pCardY + 36, pCardW - 20, 24, 18, app.font, '700');
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, pk.oppJoined ? oppModeLabel : '等待进入房间...', oxCard + pCardW / 2, pCardY + 72, pCardW - 18, 19, 14, app.font, '500');
  ctx.fillStyle = !pk.oppJoined ? theme.textMuted : pk.oppReady ? '#38BDF8' : theme.near;
  drawFittedText(ctx, !pk.oppJoined ? '未加入' : pk.oppReady ? '✓ 已准备' : '未准备', oxCard + pCardW / 2, pCardY + 108, pCardW - 20, 22, 16, app.font, '700');

  /* Pre-match Input Method Selector: 26键 | 9键 | 随机输入法 */
  var mRowY = pCardY + pCardH + 16;
  var mGap = 10;
  var mW = Math.floor((panelW - 52 - mGap * 2) / 3);
  var modeOpts = [
    { id: '26',     label: '26 键' },
    { id: '9',      label: '9 键' },
    { id: 'random', label: '随机输入法' }
  ];
  var modeBtns = [];
  for (var mi = 0; mi < modeOpts.length; mi++) {
    var mr = { id: modeOpts[mi].id, x: px + 26 + mi * (mW + mGap), y: mRowY, w: mW, h: 52 };
    drawPillButton(ctx, mr, modeOpts[mi].label, { active: pk.myModePref === mr.id, radius: 14, fontSize: 20 }, app.font);
    modeBtns.push(mr);
  }

  /* Notice line */
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, pk.noticeText || '双方同打完全相同的 15 个词 · 都准备后同步开打', cx, mRowY + 74, panelW - 52, 19, 14, app.font, '500');

  /* Ready + Leave buttons */
  var readyBtn = { x: px + 26, y: py + panelH - 144, w: panelW - 52, h: 70 };
  var readyLabel = (pk.myReady && pk.oppReady)
    ? '双方已就绪，正在同步开局...'
    : pk.myReady
      ? (pk.oppJoined ? '已准备（等对手点准备...）' : '已准备（等对手进房并准备...）')
      : '确认准备（双方都准备即开局）';
  drawPillButton(ctx, readyBtn, readyLabel, {
    primary: !pk.myReady,
    active: pk.myReady,
    radius: 20,
    fontSize: 23
  }, app.font);

  var leaveBtn2 = { x: px + 26, y: py + panelH - 64, w: panelW - 52, h: 48 };
  drawPillButton(ctx, leaveBtn2, '离开当前房间', { radius: 14, fontSize: 20 }, app.font);

  if (out) {
    out.copyBtn = copyBtn;
    out.readyBtn = readyBtn;
    out.modeBtns = modeBtns;
    out.leaveBtn2 = leaveBtn2;
  }
}

export function handlePkTap(p, out, app, onModeToggle) {
  var pk = app && app.pk;
  if (!pk || !p || !out) return true;
  if (pk.state.phase === 'countdown') return true;

  if (hitTest(out.leaveBtn, p) || hitTest(out.leaveBtn2, p)) {
    pk.leavePk();
    game.showHome = true;
    return true;
  }
  if (hitTest(out.createBtn, p)) {
    pk.createRoom(game.packIndex);
    return true;
  }
  if (out.padBtns) {
    for (var i = 0; i < out.padBtns.length; i++) {
      var pb = out.padBtns[i];
      if (hitTest(pb, p)) {
        if (pb.val === '清空') pk.state.inputCode = '';
        else if (pb.val === '删') pk.state.inputCode = pk.state.inputCode.slice(0, -1);
        else if (pk.state.inputCode.length < 4) pk.state.inputCode += pb.val;
        else return true;
        vibrateKey(app);
        return true;
      }
    }
  }
  if (hitTest(out.joinBtn, p)) {
    pk.joinRoom(pk.state.inputCode);
    return true;
  }
  if (hitTest(out.copyBtn, p)) {
    pk.copyInviteLink();
    return true;
  }
  if (hitTest(out.readyBtn, p)) {
    pk.toggleReady();
    return true;
  }
  if (out.modeBtns) {
    for (var mi = 0; mi < out.modeBtns.length; mi++) {
      if (hitTest(out.modeBtns[mi], p)) {
        var chosen = out.modeBtns[mi].id;
        pk.setMyModePref(chosen);
        if (chosen === '26' || chosen === '9') {
          if (game.mode !== chosen && typeof onModeToggle === 'function') onModeToggle();
        }
        return true;
      }
    }
  }
  if (hitTest(out.rematchBtn, p)) {
    pk.requestRematch(game.packIndex);
    return true;
  }
  if (hitTest(out.lbBtn, p)) {
    pk.leavePk();
    openLeaderboard();
    return true;
  }
  return true;
}
