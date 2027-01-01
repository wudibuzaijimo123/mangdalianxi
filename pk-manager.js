import { createWsRelay } from './ws-relay.js?v=14';

var msgSeq = 0;

function genClientId() {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

function genRoomCode() {
  return String(1000 + Math.floor(Math.random() * 9000));
}

function genSeed() {
  return Math.floor(100000 + Math.random() * 899999);
}

export function computePkScore(accuracy, kps) {
  var acc = Math.max(0, Math.min(100, Number(accuracy) || 0));
  var speed = Math.max(0, Number(kps) || 0);
  var accScore = Math.round(acc * 100); // 0 .. 10000
  var speedFactor = Math.min(1, speed / 6.0);
  var speedBonus = Math.round(5000 * speedFactor * Math.pow(acc / 100, 1.5)); // 0 .. 5000
  return {
    accScore: accScore,
    speedBonus: speedBonus,
    total: accScore + speedBonus
  };
}

export function createPkManager(callbacks) {
  var myId = genClientId();
  var relay = null;
  var heartbeatTimer = null;
  var countdownTimer = null;

  var state = {
    active: false,          // Currently in PK mode (lobby, countdown, playing, or result)
    phase: 'idle',          // 'idle' | 'lobby' | 'countdown' | 'playing' | 'finished'
    netStatus: 'idle',      // 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'
    railCount: 0,
    roomCode: '',
    inputCode: '',          // 4-digit keypad input for joining
    isHost: false,
    seed: 0,
    packIndex: 0,
    matchId: 0,
    myReady: false,
    myModePref: '26',       // '26' | '9' | 'random'
    oppJoined: false,
    oppReady: false,
    oppIsHost: false,
    oppModePref: '26',
    oppId: '',
    oppLastSeen: 0,
    countdownNum: 3,
    copiedNotice: 0,
    noticeText: '',
    me: {
      wordsDone: 0,
      accuracy: 100,
      durationSec: 0,
      kps: 0,
      pkScore: 0,
      mode: '26',
      finished: false
    },
    opp: {
      wordsDone: 0,
      accuracy: 100,
      durationSec: 0,
      kps: 0,
      pkScore: 0,
      mode: '26',
      finished: false
    }
  };

  function notify() {
    if (callbacks && typeof callbacks.onUpdate === 'function') callbacks.onUpdate(state);
  }

  function sendPacket(type, extra) {
    if (!relay || !relay.connected || !state.roomCode) return;
    msgSeq += 1;
    var msg = Object.assign({
      mid: myId + '_' + msgSeq,
      type: type,
      from: myId,
      room: state.roomCode,
      matchId: state.matchId,
      seed: state.seed,
      packIndex: state.packIndex,
      isHost: state.isHost,
      ready: state.myReady,
      modePref: state.myModePref,
      phase: state.phase,
      stats: state.me,
      ts: Date.now()
    }, extra || {});
    relay.publish(state.roomCode, msg);
  }

  function startCountdown(seed, packIndex, matchId) {
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    state.seed = seed;
    state.packIndex = packIndex;
    state.matchId = matchId;
    state.phase = 'countdown';
    state.countdownNum = 3;
    state.me.wordsDone = 0;
    state.me.accuracy = 100;
    state.me.durationSec = 0;
    state.me.kps = 0;
    state.me.pkScore = 0;
    state.me.finished = false;
    state.opp.wordsDone = 0;
    state.opp.accuracy = 100;
    state.opp.durationSec = 0;
    state.opp.kps = 0;
    state.opp.pkScore = 0;
    state.opp.finished = false;

    if (callbacks && typeof callbacks.onPrepareMatch === 'function') {
      callbacks.onPrepareMatch(state.seed, state.packIndex);
    }
    notify();

    countdownTimer = setInterval(function () {
      state.countdownNum -= 1;
      if (state.countdownNum <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        state.phase = 'playing';
        if (callbacks && typeof callbacks.onMatchStart === 'function') {
          callbacks.onMatchStart(state.seed, state.packIndex);
        }
      }
      notify();
    }, 850);
  }

  function amILeader() {
    if (state.isHost && !state.oppIsHost) return true;
    if (state.isHost && state.oppIsHost) return !state.oppId || myId < state.oppId;
    /* Neither clicked Create (e.g., both joined room 1234 manually): elect smaller clientId as leader! */
    if (!state.isHost && !state.oppIsHost && state.oppId) return myId < state.oppId;
    return false;
  }

  function tryLaunchIfBothReady() {
    if (state.phase !== 'lobby' || !state.oppJoined || !state.myReady || !state.oppReady) return;
    if (!amILeader()) return;
    if (!state.seed) state.seed = genSeed();
    if (!state.matchId) state.matchId = 1;
    var launchSeed = state.seed;
    var launchPack = state.packIndex;
    var launchMatch = state.matchId;
    startCountdown(launchSeed, launchPack, launchMatch);
    sendPacket('start', { seed: launchSeed, packIndex: launchPack, matchId: launchMatch });
    /* Redundant broadcast 250ms later to guard against transient QoS-0 drop */
    setTimeout(function () {
      if (state.active && (state.phase === 'countdown' || state.phase === 'playing') && state.matchId === launchMatch) {
        sendPacket('start', { seed: launchSeed, packIndex: launchPack, matchId: launchMatch });
      }
    }, 250);
  }

  function handleIncoming(msgRoom, rawOrObj) {
    if (msgRoom && state.roomCode && msgRoom !== state.roomCode) return;
    var msg = (rawOrObj && typeof rawOrObj === 'object') ? rawOrObj : null;
    if (!msg) {
      try { msg = JSON.parse(rawOrObj); } catch (_) { return; }
    }
    if (!msg || msg.from === myId) return;

    /* Detect opponent joining */
    var wasJoined = state.oppJoined;
    state.oppJoined = true;
    state.oppId = msg.from;
    state.oppIsHost = !!msg.isHost;
    state.oppLastSeen = Date.now();

    /* Sync seed/pack from host when guest joins */
    if (!state.isHost && msg.isHost && msg.seed && state.phase === 'lobby') {
      state.seed = msg.seed;
      state.packIndex = typeof msg.packIndex === 'number' ? msg.packIndex : 0;
      state.matchId = msg.matchId || 1;
    }

    if (msg.type === 'hello') {
      if (!wasJoined) {
        state.noticeText = '对手已进入房间！双方选择输入法并都点「准备」后开局';
      }
      state.oppReady = !!msg.ready;
      if (msg.modePref) state.oppModePref = msg.modePref;
      if (msg.stats) Object.assign(state.opp, msg.stats);
      sendPacket('ack');
    } else if (msg.type === 'ack' || msg.type === 'ready' || msg.type === 'mode' || msg.type === 'hb') {
      if (!wasJoined && state.phase === 'lobby') {
        state.noticeText = '已连上对手！选好输入法并点「确认准备」即刻开局';
      }
      state.oppReady = !!msg.ready;
      if (msg.modePref) state.oppModePref = msg.modePref;
      if (msg.stats && (state.phase === 'playing' || state.phase === 'finished')) {
        Object.assign(state.opp, msg.stats);
      } else if (msg.stats && msg.stats.mode) {
        state.opp.mode = msg.stats.mode;
      }
      /* Resync: if I already launched countdown/playing and opponent's hb says they're still in lobby, resend start! */
      if ((state.phase === 'countdown' || state.phase === 'playing') && msg.phase === 'lobby' && state.seed) {
        sendPacket('start', { seed: state.seed, packIndex: state.packIndex, matchId: state.matchId });
      }
    } else if (msg.type === 'start') {
      if (msg.stats && msg.stats.mode) state.opp.mode = msg.stats.mode;
      if (state.phase !== 'countdown' && state.phase !== 'playing') {
        startCountdown(msg.seed || state.seed || genSeed(), typeof msg.packIndex === 'number' ? msg.packIndex : state.packIndex, msg.matchId || state.matchId || 1);
      }
    } else if (msg.type === 'progress' || msg.type === 'finish') {
      if (msg.stats) {
        Object.assign(state.opp, msg.stats);
        if (msg.type === 'finish') state.opp.finished = true;
      }
    } else if (msg.type === 'rematch') {
      state.myReady = false;
      state.oppReady = false;
      state.seed = msg.seed || state.seed;
      state.packIndex = typeof msg.packIndex === 'number' ? msg.packIndex : state.packIndex;
      state.matchId = msg.matchId || (state.matchId + 1);
      state.phase = 'lobby';
      state.noticeText = '新一轮 15 词已备好！双方重新选择输入法并点击准备';
    } else if (msg.type === 'leave') {
      state.oppJoined = false;
      state.oppReady = false;
      state.oppIsHost = false;
      state.noticeText = '对手已离开房间';
    }

    tryLaunchIfBothReady();
    notify();
  }

  function connectRoom(roomCode, isHost, packIndex) {
    cleanupNet();
    state.active = true;
    state.phase = 'lobby';
    state.roomCode = String(roomCode).slice(0, 4);
    state.isHost = !!isHost;
    state.packIndex = typeof packIndex === 'number' ? packIndex : 0;
    state.seed = isHost ? genSeed() : 0;
    state.matchId = 1;
    state.myReady = false; // Both players must explicitly click Ready before entering!
    state.oppJoined = false;
    state.oppReady = false;
    state.oppIsHost = false;
    state.oppId = '';
    state.noticeText = isHost ? '房间已创建！选好输入法后等待好友加入，双方都准备即开局' : '正在加入房间 ' + state.roomCode + '...';

    relay = createWsRelay({
      onStatus: function (st, route) {
        state.netStatus = st;
        state.railCount = st === 'connected' ? 1 : 0;
        var routeLabel = route === 'backup' ? '永久备用加速服' : '专属高速服';
        if (st === 'connected') {
          state.noticeText = state.isHost
            ? (state.oppJoined ? '对手已就位！双方选好输入法并点准备即开局' : '已连上' + routeLabel + '，等待对手加入房间 ' + state.roomCode)
            : (state.oppJoined ? '已进入房间！双方选好输入法并点准备即开局' : '已连上' + routeLabel + '，等待房间 ' + state.roomCode + ' 对手加入...');
        } else if (st === 'reconnecting' || st === 'error') {
          state.noticeText = route === 'backup' ? '正在切换至永久备用加速服...' : '网络连接不稳定，正在自动重连...';
        }
        notify();
      },
      onConnect: function () {
        relay.join(state.roomCode);
        setTimeout(function () { sendPacket('hello'); }, 40);
        setTimeout(function () { sendPacket('hello'); }, 300);
      },
      onMessage: handleIncoming
    });
    relay.connect(state.roomCode);

    heartbeatTimer = setInterval(function () {
      if (!state.active) return;
      /* Clear stale opponent if silent for >9s in lobby */
      if (state.phase === 'lobby' && state.oppJoined && state.oppLastSeen > 0 && Date.now() - state.oppLastSeen > 9000) {
        state.oppJoined = false;
        state.oppReady = false;
        state.oppIsHost = false;
        state.noticeText = '对手连接超时，等待重新加入...';
        notify();
      }
      if (relay && relay.connected) {
        if (state.phase === 'lobby' && state.oppJoined && state.myReady && state.oppReady) {
          tryLaunchIfBothReady();
        }
        sendPacket(state.oppJoined ? 'hb' : 'hello');
      }
    }, 1200);
    notify();
  }

  function cleanupNet() {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    if (relay) {
      try {
        if (relay.connected && state.roomCode) sendPacket('leave');
      } catch (_) {}
      relay.disconnect();
      relay = null;
    }
  }

  function openEntry() {
    state.active = true;
    if (!state.roomCode) {
      state.phase = 'lobby';
      state.inputCode = '';
      state.noticeText = '创建房间生成 4 位房号，或输入好友的 4 位房号实时 PK';
    }
    notify();
  }

  function createRoom(packIndex) {
    connectRoom(genRoomCode(), true, packIndex);
  }

  function joinRoom(code) {
    var clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      state.noticeText = '请输入完整的 4 位数字房间号';
      notify();
      return false;
    }
    connectRoom(clean, false, 0);
    return true;
  }

  function toggleReady() {
    if (state.phase !== 'lobby' || !state.roomCode) return;
    state.myReady = !state.myReady;
    sendPacket('ready');
    tryLaunchIfBothReady();
    notify();
  }

  function requestRematch(packIndex) {
    state.seed = genSeed();
    state.packIndex = typeof packIndex === 'number' ? packIndex : state.packIndex;
    state.matchId += 1;
    state.isHost = true;
    state.myReady = false;
    state.oppReady = false;
    state.phase = 'lobby';
    state.noticeText = '新一轮 15 词已备好！双方重新选择输入法并点击准备';
    sendPacket('rematch', { seed: state.seed, packIndex: state.packIndex, matchId: state.matchId });
    notify();
  }

  function updateMyProgress(stats) {
    if (!state.active || (state.phase !== 'playing' && state.phase !== 'finished')) return;
    Object.assign(state.me, stats);
    sendPacket(stats.finished ? 'finish' : 'progress');
  }

  function finishMyRound(stats) {
    state.phase = 'finished';
    Object.assign(state.me, stats, { finished: true });
    sendPacket('finish');
    notify();
  }

  function getInviteUrl() {
    try {
      var base = window.location.origin + window.location.pathname;
      return base + '?pk=' + state.roomCode;
    } catch (_) {
      return 'https://wudibuzaijimo123.github.io/mangdalianxi/?pk=' + state.roomCode;
    }
  }

  function copyInviteLink() {
    var url = getInviteUrl();
    var text = '来和我实时盲打 PK！同题 15 词比手速与准确率，房间号 ' + state.roomCode + '：' + url;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(function () {});
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      state.copiedNotice = 2.4;
      state.noticeText = '已复制邀请链接与房间号 ' + state.roomCode + '，快发微信给好友！';
    } catch (_) {
      state.noticeText = '把房间号 ' + state.roomCode + ' 发给好友即可加入';
    }
    notify();
  }

  function leavePk() {
    cleanupNet();
    state.active = false;
    state.phase = 'idle';
    state.netStatus = 'idle';
    state.roomCode = '';
    state.inputCode = '';
    state.isHost = false;
    state.myReady = false;
    state.oppJoined = false;
    state.oppReady = false;
    state.noticeText = '';
    notify();
  }

  function tick(dt) {
    if (state.copiedNotice > 0) {
      state.copiedNotice = Math.max(0, state.copiedNotice - dt);
    }
  }

  /* Cleanly notify peer on tab close */
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', function () {
      if (relay && relay.connected && state.roomCode) {
        sendPacket('leave');
      }
    });
  }

  function setMyModePref(pref) {
    state.myModePref = pref === '9' ? '9' : pref === 'random' ? 'random' : '26';
    if (pref === '26' || pref === '9') {
      state.me.mode = pref;
    }
    /* Changing input method cancels ready until confirmed again */
    if (state.phase === 'lobby' && state.myReady) {
      state.myReady = false;
    }
    sendPacket('mode');
    notify();
  }

  function resolveMyModeForMatch() {
    if (state.myModePref === 'random') {
      var picked = Math.random() < 0.5 ? '26' : '9';
      state.me.mode = picked;
      return picked;
    }
    state.me.mode = state.myModePref;
    return state.myModePref;
  }

  return {
    state: state,
    openEntry: openEntry,
    createRoom: createRoom,
    joinRoom: joinRoom,
    toggleReady: toggleReady,
    setMyModePref: setMyModePref,
    resolveMyModeForMatch: resolveMyModeForMatch,
    requestRematch: requestRematch,
    updateMyProgress: updateMyProgress,
    finishMyRound: finishMyRound,
    copyInviteLink: copyInviteLink,
    getInviteUrl: getInviteUrl,
    leavePk: leavePk,
    tick: tick
  };
}
