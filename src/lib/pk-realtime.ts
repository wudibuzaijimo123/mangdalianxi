import Taro from '@tarojs/taro';

/* Real-time 1v1 PK client ported from the web version's pk-manager + ws-relay.
   Primary: Hong Kong Aliyun ECS (low latency).
   Permanent Free Backup: Cloudflare Workers + Durable Objects (pk-cf.yhj123.dpdns.org),
   automatically engaged when the primary server is unreachable/expired. */

export const PK_WS_URL = 'wss://api.game.yhj123.dpdns.org/mangda-pk-ws';
export const PK_WS_BACKUP_URL = 'wss://pk-cf.yhj123.dpdns.org/mangda-pk-ws';
export const PK_WS_URLS = [PK_WS_URL, PK_WS_BACKUP_URL];

export type PkModePref = '26' | '9' | 'random';
export type PkPhase = 'idle' | 'lobby' | 'countdown' | 'playing' | 'finished';
export type PkNetStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface PkStats {
  wordsDone: number;
  accuracy: number;
  durationSec: number;
  kps: number;
  pkScore: number;
  mode: '26' | '9';
  finished: boolean;
}

export interface PkState {
  active: boolean;
  phase: PkPhase;
  netStatus: PkNetStatus;
  roomCode: string;
  isHost: boolean;
  seed: number;
  packIndex: number;
  matchId: number;
  myReady: boolean;
  myModePref: PkModePref;
  oppJoined: boolean;
  oppReady: boolean;
  oppIsHost: boolean;
  oppId: string;
  oppLastSeen: number;
  oppModePref: PkModePref;
  countdownNum: number;
  copiedNotice: number;
  noticeText: string;
  me: PkStats;
  opp: PkStats;
}

export interface PkCallbacks {
  onPrepareMatch: (seed: number, packIndex: number) => void;
  onMatchStart: (seed: number, packIndex: number) => void;
}

function genId() {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}

function genRoomCode() {
  return String(1000 + Math.floor(Math.random() * 9000));
}

function genSeed() {
  return Math.floor(100000 + Math.random() * 899999);
}

function emptyStats(): PkStats {
  return { wordsDone: 0, accuracy: 100, durationSec: 0, kps: 0, pkScore: 0, mode: '26', finished: false };
}

function cloneState(s: PkState): PkState {
  return { ...s, me: { ...s.me }, opp: { ...s.opp } };
}

/* ------------------------------------------------------------------ */
/* Low level socket relay (WebSocket compatible, works over Taro/tt)    */
/* ------------------------------------------------------------------ */

interface RelayOptions {
  onStatus?: (st: PkNetStatus, route?: 'primary' | 'backup') => void;
  onConnect?: () => void;
  onMessage?: (room: string, data: any) => void;
}

interface RelayHandle {
  send: (obj: any) => boolean;
  close: () => void;
}

function openSocket(url: string, onOpen: () => void, onMessage: (raw: any) => void, onClose: () => void): RelayHandle | null {
  const anyTaro = Taro as any;

  const attach = (task: any) => {
    let closed = false;
    const isTaroTask = typeof task.onOpen === 'function';
    if (isTaroTask) {
      task.onOpen(() => { if (!closed) onOpen(); });
      task.onMessage((res: any) => { if (!closed) onMessage(res && typeof res === 'object' && 'data' in res ? res.data : res); });
      task.onClose(() => { if (!closed) { closed = true; onClose(); } });
      task.onError(() => { if (!closed) { closed = true; try { task.close({}); } catch (_) { /* noop */ } onClose(); } });
    } else {
      task.onopen = () => { if (!closed) onOpen(); };
      task.onmessage = (ev: any) => { if (!closed) onMessage(ev && ev.data); };
      task.onclose = () => { if (!closed) { closed = true; onClose(); } };
      task.onerror = () => { if (!closed) { closed = true; onClose(); } };
    }
    return {
      send: (obj: any) => {
        if (closed) return false;
        try {
          if (typeof task.send === 'function') {
            const payload = JSON.stringify(obj);
            if (isTaroTask) {
              task.send({ data: payload });
            } else {
              task.send(payload);
            }
            return true;
          }
        } catch (_) { /* noop */ }
        return false;
      },
      close: () => {
        if (closed) return;
        closed = true;
        try {
          if (isTaroTask) task.close({});
          else task.close();
        } catch (_) { /* noop */ }
      }
    };
  };

  /* In PC browser H5 preview, prefer native browser WebSocket first so JSON strings
     reach wss://api.game.yhj123.dpdns.org/mangda-pk-ws directly with zero shim issues. */
  const hasNativeWs = typeof WebSocket === 'function' || (typeof window !== 'undefined' && typeof (window as any).WebSocket === 'function');
  const isMiniApp = typeof anyTaro.getEnv === 'function' && anyTaro.getEnv() !== 'WEB';

  if (isMiniApp) {
    try {
      if (typeof anyTaro.connectSocket === 'function') {
        const task: any = anyTaro.connectSocket({ url, success: () => {}, fail: () => {} });
        if (task && typeof task.then === 'function') {
          let handle: RelayHandle | null = null;
          let aborted = false;
          task.then((t: any) => {
            if (aborted) { try { t.close?.({}); } catch (_) { /* noop */ } return; }
            handle = attach(t);
          }).catch(() => onClose());
          return {
            send: (obj: any) => (handle ? handle.send(obj) : false),
            close: () => { aborted = true; if (handle) handle.close(); }
          };
        }
        if (task && (typeof task.onOpen === 'function' || 'onopen' in task)) {
          return attach(task);
        }
      }
    } catch (err) {
      console.warn('[pk] connectSocket fail', err);
    }
  }

  if (hasNativeWs) {
    try {
      const WS: any = typeof WebSocket === 'function' ? WebSocket : (window as any).WebSocket;
      const ws = new WS(url);
      return attach(ws);
    } catch (err) {
      console.warn('[pk] WebSocket fail', err);
    }
  }

  try {
    if (typeof anyTaro.connectSocket === 'function') {
      const task: any = anyTaro.connectSocket({ url, success: () => {}, fail: () => {} });
      if (task && (typeof task.onOpen === 'function' || 'onopen' in task)) {
        return attach(task);
      }
    }
  } catch (err) {
    console.warn('[pk] connectSocket fallback fail', err);
  }
  onClose();
  return null;
}

class Relay {
  private opts: RelayOptions;
  private handle: RelayHandle | null = null;
  private connected = false;
  private closedByUser = false;
  private activeRoom = '';
  private pingTimer: any = null;
  private reconnectTimer: any = null;
  private connectTimer: any = null;
  private retryCount = 0;
  private endpointIdx = 0;
  private consecutiveFails = 0;

  constructor(opts: RelayOptions) {
    this.opts = opts;
  }

  private routeKind(): 'primary' | 'backup' {
    return this.endpointIdx === 0 ? 'primary' : 'backup';
  }

  private currentUrl(): string {
    const base = PK_WS_URLS[this.endpointIdx] || PK_WS_URL;
    if (this.endpointIdx === 1 && this.activeRoom) {
      return `${base}?room=${encodeURIComponent(this.activeRoom)}`;
    }
    return base;
  }

  private emitStatus(st: PkNetStatus) {
    this.opts.onStatus?.(st, this.routeKind());
  }

  private clearTimers() {
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
  }

  private rawSend(obj: any): boolean {
    if (!this.connected || !this.handle) return false;
    return this.handle.send(obj);
  }

  private scheduleReconnect(wasEverOpened: boolean) {
    if (this.closedByUser || this.reconnectTimer) return;
    this.retryCount += 1;
    let delay = Math.min(3000, 450 + this.retryCount * 400);

    if (!wasEverOpened) {
      this.consecutiveFails += 1;
      if (this.endpointIdx === 0 && this.consecutiveFails >= 2) {
        this.endpointIdx = 1;
        this.consecutiveFails = 0;
        delay = 180;
      } else if (this.endpointIdx === 1 && this.consecutiveFails >= 3) {
        this.endpointIdx = 0;
        this.consecutiveFails = 0;
        delay = 450;
      }
    } else {
      this.consecutiveFails = 0;
    }

    this.emitStatus('reconnecting');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedByUser) this.open();
    }, delay);
  }

  private open() {
    this.clearTimers();
    if (this.handle) {
      try { this.handle.close(); } catch (_) { /* noop */ }
      this.handle = null;
    }
    let openedThisAttempt = false;
    this.emitStatus(this.retryCount > 0 ? 'reconnecting' : 'connecting');
    const url = this.currentUrl();
    const timeoutMs = this.endpointIdx === 0 ? 3500 : 6500;
    this.handle = openSocket(
      url,
      () => {
        openedThisAttempt = true;
        this.connected = true;
        this.retryCount = 0;
        this.consecutiveFails = 0;
        if (this.connectTimer) { clearTimeout(this.connectTimer); this.connectTimer = null; }
        if (this.activeRoom) this.rawSend({ op: 'join', room: this.activeRoom });
        this.emitStatus('connected');
        this.opts.onConnect?.();
        this.pingTimer = setInterval(() => this.rawSend({ op: 'ping' }), 20000);
      },
      (raw) => {
        let msg: any = raw;
        if (typeof raw === 'string') {
          try { msg = JSON.parse(raw); } catch (_) { return; }
        }
        if (msg && msg.op === 'msg' && msg.data) {
          this.opts.onMessage?.(msg.room || this.activeRoom, msg.data);
        }
      },
      () => {
        this.connected = false;
        this.handle = null;
        this.clearTimers();
        if (!this.closedByUser) this.scheduleReconnect(openedThisAttempt);
      }
    );
    this.connectTimer = setTimeout(() => {
      if (!this.connected && this.handle) {
        const stale = this.handle;
        this.handle = null;
        try { stale.close(); } catch (_) { /* noop */ }
        if (!this.closedByUser) this.scheduleReconnect(false);
      }
    }, timeoutMs);
  }

  connect(room?: string) {
    if (room) this.activeRoom = room;
    this.closedByUser = false;
    this.retryCount = 0;
    this.endpointIdx = 0;
    this.consecutiveFails = 0;
    this.open();
  }

  join(room: string) {
    this.activeRoom = room;
    if (this.connected) this.rawSend({ op: 'join', room });
  }

  publish(room: string, data: any): boolean {
    const target = room || this.activeRoom;
    if (!target || !this.connected) return false;
    return this.rawSend({ op: 'pub', room: target, data });
  }

  leave() {
    if (this.connected) this.rawSend({ op: 'leave' });
    this.activeRoom = '';
  }

  disconnect() {
    this.closedByUser = true;
    this.connected = false;
    this.activeRoom = '';
    this.clearTimers();
    if (this.handle) {
      try { this.handle.close(); } catch (_) { /* noop */ }
      this.handle = null;
    }
  }
}

/* ------------------------------------------------------------------ */
/* PK state machine                                                     */
/* ------------------------------------------------------------------ */

export class PkClient {
  state: PkState = {
    active: false,
    phase: 'idle',
    netStatus: 'idle',
    roomCode: '',
    isHost: false,
    seed: 0,
    packIndex: 0,
    matchId: 1,
    myReady: false,
    myModePref: '26',
    oppJoined: false,
    oppReady: false,
    oppIsHost: false,
    oppId: '',
    oppLastSeen: 0,
    oppModePref: '26',
    countdownNum: 3,
    copiedNotice: 0,
    noticeText: '',
    me: emptyStats(),
    opp: emptyStats()
  };

  private myId = genId();
  private msgSeq = 0;
  private relay: Relay | null = null;
  private heartbeatTimer: any = null;
  private countdownTimer: any = null;
  private callbacks: PkCallbacks;
  private listeners = new Set<() => void>();

  constructor(callbacks: PkCallbacks) {
    this.callbacks = callbacks;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  getState(): PkState {
    return cloneState(this.state);
  }

  private notify() {
    this.listeners.forEach((fn) => { try { fn(); } catch (_) { /* noop */ } });
  }

  private sendPacket(type: string, extra?: Record<string, any>) {
    if (!this.relay || this.state.netStatus !== 'connected' || !this.state.roomCode) return;
    this.msgSeq += 1;
    const msg: any = {
      mid: this.myId + '_' + this.msgSeq,
      type,
      from: this.myId,
      room: this.state.roomCode,
      matchId: this.state.matchId,
      seed: this.state.seed,
      packIndex: this.state.packIndex,
      isHost: this.state.isHost,
      ready: this.state.myReady,
      modePref: this.state.myModePref,
      phase: this.state.phase,
      stats: { ...this.state.me },
      ts: Date.now(),
      ...(extra || {})
    };
    this.relay.publish(this.state.roomCode, msg);
  }

  private startCountdown(seed: number, packIndex: number, matchId: number) {
    if (this.countdownTimer) { clearInterval(this.countdownTimer); this.countdownTimer = null; }
    this.state.seed = seed;
    this.state.packIndex = packIndex;
    this.state.matchId = matchId;
    this.state.phase = 'countdown';
    this.state.countdownNum = 3;
    this.state.me = { ...emptyStats(), mode: this.state.me.mode };
    this.state.opp = { ...emptyStats(), mode: this.state.opp.mode };
    this.callbacks.onPrepareMatch(seed, packIndex);
    this.notify();

    this.countdownTimer = setInterval(() => {
      this.state.countdownNum -= 1;
      if (this.state.countdownNum <= 0) {
        if (this.countdownTimer) { clearInterval(this.countdownTimer); this.countdownTimer = null; }
        this.state.phase = 'playing';
        this.callbacks.onMatchStart(seed, packIndex);
      }
      this.notify();
    }, 850);
  }

  private amILeader(): boolean {
    const s = this.state;
    if (s.isHost && !s.oppIsHost) return true;
    if (s.isHost && s.oppIsHost) return !s.oppId || this.myId < s.oppId;
    if (!s.isHost && !s.oppIsHost && s.oppId) return this.myId < s.oppId;
    return false;
  }

  private tryLaunchIfBothReady() {
    const s = this.state;
    if (s.phase !== 'lobby' || !s.oppJoined || !s.myReady || !s.oppReady) return;
    if (!this.amILeader()) return;
    if (!s.seed) s.seed = genSeed();
    if (!s.matchId) s.matchId = 1;
    const launchSeed = s.seed;
    const launchPack = s.packIndex;
    const launchMatch = s.matchId;
    this.startCountdown(launchSeed, launchPack, launchMatch);
    this.sendPacket('start', { seed: launchSeed, packIndex: launchPack, matchId: launchMatch });
    setTimeout(() => {
      if (this.state.active && (this.state.phase === 'countdown' || this.state.phase === 'playing') && this.state.matchId === launchMatch) {
        this.sendPacket('start', { seed: launchSeed, packIndex: launchPack, matchId: launchMatch });
      }
    }, 250);
  }

  private handleIncoming = (msgRoom: string, raw: any) => {
    const s = this.state;
    if (msgRoom && s.roomCode && msgRoom !== s.roomCode) return;
    const msg = raw && typeof raw === 'object' ? raw : null;
    if (!msg || msg.from === this.myId) return;

    const wasJoined = s.oppJoined;
    s.oppJoined = true;
    s.oppId = msg.from;
    s.oppIsHost = !!msg.isHost;
    s.oppLastSeen = Date.now();

    if (!s.isHost && msg.isHost && msg.seed && s.phase === 'lobby') {
      s.seed = msg.seed;
      s.packIndex = typeof msg.packIndex === 'number' ? msg.packIndex : 0;
      s.matchId = msg.matchId || 1;
    }

    if (msg.type === 'hello') {
      if (!wasJoined) s.noticeText = '对手已进入房间！双方选择输入法并都点「准备」后开局';
      s.oppReady = !!msg.ready;
      if (msg.modePref) s.oppModePref = msg.modePref;
      if (msg.stats) Object.assign(s.opp, msg.stats);
      this.sendPacket('ack');
    } else if (msg.type === 'ack' || msg.type === 'ready' || msg.type === 'mode' || msg.type === 'hb') {
      if (!wasJoined && s.phase === 'lobby') s.noticeText = '已连上对手！选好输入法并点「确认准备」即刻开局';
      s.oppReady = !!msg.ready;
      if (msg.modePref) s.oppModePref = msg.modePref;
      if (msg.stats && (s.phase === 'playing' || s.phase === 'finished')) {
        Object.assign(s.opp, msg.stats);
      } else if (msg.stats && msg.stats.mode) {
        s.opp.mode = msg.stats.mode;
      }
      if ((s.phase === 'countdown' || s.phase === 'playing') && msg.phase === 'lobby' && s.seed) {
        this.sendPacket('start', { seed: s.seed, packIndex: s.packIndex, matchId: s.matchId });
      }
    } else if (msg.type === 'start') {
      if (msg.stats && msg.stats.mode) s.opp.mode = msg.stats.mode;
      if (s.phase !== 'countdown' && s.phase !== 'playing') {
        this.startCountdown(
          msg.seed || s.seed || genSeed(),
          typeof msg.packIndex === 'number' ? msg.packIndex : s.packIndex,
          msg.matchId || s.matchId || 1
        );
      }
    } else if (msg.type === 'progress' || msg.type === 'finish') {
      if (msg.stats) {
        Object.assign(s.opp, msg.stats);
        if (msg.type === 'finish') s.opp.finished = true;
      }
    } else if (msg.type === 'rematch') {
      s.myReady = false;
      s.oppReady = false;
      s.seed = msg.seed || s.seed;
      s.packIndex = typeof msg.packIndex === 'number' ? msg.packIndex : s.packIndex;
      s.matchId = msg.matchId || s.matchId + 1;
      s.phase = 'lobby';
      s.noticeText = '新一轮 15 词已备好！双方重新选择输入法并点击准备';
    } else if (msg.type === 'leave') {
      s.oppJoined = false;
      s.oppReady = false;
      s.oppIsHost = false;
      s.noticeText = '对手已离开房间';
    }

    this.tryLaunchIfBothReady();
    this.notify();
  };

  private connectRoom(roomCode: string, isHost: boolean, packIndex: number) {
    this.cleanupNet();
    const s = this.state;
    s.active = true;
    s.phase = 'lobby';
    s.roomCode = String(roomCode).slice(0, 4);
    s.isHost = !!isHost;
    s.packIndex = typeof packIndex === 'number' ? packIndex : 0;
    s.seed = isHost ? genSeed() : 0;
    s.matchId = 1;
    s.myReady = false;
    s.oppJoined = false;
    s.oppReady = false;
    s.oppIsHost = false;
    s.oppId = '';
    s.copiedNotice = 0;
    s.me = { ...emptyStats(), mode: s.myModePref === '9' ? '9' : '26' };
    s.opp = emptyStats();
    s.noticeText = isHost ? '房间已创建！选好输入法后等待好友加入，双方都准备即开局' : '正在加入房间 ' + s.roomCode + '...';

    this.relay = new Relay({
      onStatus: (st, route) => {
        s.netStatus = st;
        const routeLabel = route === 'backup' ? '永久备用加速服' : '专属高速服';
        if (st === 'connected') {
          s.noticeText = s.isHost
            ? (s.oppJoined ? '对手已就位！双方选好输入法并点准备即开局' : `已连上${routeLabel}，等待对手加入房间 ` + s.roomCode)
            : (s.oppJoined ? '已进入房间！双方选好输入法并点准备即开局' : `已连上${routeLabel}，等待房间 ` + s.roomCode + ' 对手加入...');
        } else if (st === 'reconnecting' || st === 'error') {
          s.noticeText = route === 'backup' ? '正在切换至永久备用加速服...' : '网络波动，正在自动重连...';
        }
        this.notify();
      },
      onConnect: () => {
        this.relay?.join(s.roomCode);
        setTimeout(() => this.sendPacket('hello'), 40);
        setTimeout(() => this.sendPacket('hello'), 300);
      },
      onMessage: this.handleIncoming
    });
    this.relay.connect(s.roomCode);

    this.heartbeatTimer = setInterval(() => {
      if (!s.active) return;
      if (s.phase === 'lobby' && s.oppJoined && s.oppLastSeen > 0 && Date.now() - s.oppLastSeen > 9000) {
        s.oppJoined = false;
        s.oppReady = false;
        s.oppIsHost = false;
        s.noticeText = '对手连接超时，等待重新加入...';
        this.notify();
      }
      if (this.relay && s.netStatus === 'connected') {
        if (s.phase === 'lobby' && s.oppJoined && s.myReady && s.oppReady) this.tryLaunchIfBothReady();
        this.sendPacket(s.oppJoined ? 'hb' : 'hello');
      }
    }, 1200);
    this.notify();
  }

  private cleanupNet() {
    if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
    if (this.countdownTimer) { clearInterval(this.countdownTimer); this.countdownTimer = null; }
    if (this.relay) {
      try {
        if (this.state.netStatus === 'connected' && this.state.roomCode) this.sendPacket('leave');
      } catch (_) { /* noop */ }
      this.relay.disconnect();
      this.relay = null;
    }
  }

  openEntry() {
    this.state.active = true;
    if (!this.state.roomCode) {
      this.state.phase = 'lobby';
      this.state.noticeText = '创建房间生成 4 位房号，或输入好友的 4 位房号实时 PK';
    }
    this.notify();
  }

  createRoom(packIndex = 0) {
    this.connectRoom(genRoomCode(), true, packIndex);
  }

  joinRoom(code: string): boolean {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      this.state.noticeText = '请输入完整的 4 位数字房间号';
      this.notify();
      return false;
    }
    this.connectRoom(clean, false, 0);
    return true;
  }

  toggleReady() {
    const s = this.state;
    if (s.phase !== 'lobby' || !s.roomCode) return;
    s.myReady = !s.myReady;
    this.sendPacket('ready');
    this.tryLaunchIfBothReady();
    this.notify();
  }

  setMyModePref(pref: PkModePref) {
    const s = this.state;
    s.myModePref = pref === '9' ? '9' : pref === 'random' ? 'random' : '26';
    if (pref === '26' || pref === '9') s.me.mode = pref;
    if (s.phase === 'lobby' && s.myReady) s.myReady = false;
    this.sendPacket('mode');
    this.notify();
  }

  resolveMyModeForMatch(): '26' | '9' {
    const s = this.state;
    if (s.myModePref === 'random') {
      const picked = Math.random() < 0.5 ? '26' : '9';
      s.me.mode = picked;
      return picked;
    }
    s.me.mode = s.myModePref === '9' ? '9' : '26';
    return s.me.mode;
  }

  requestRematch(packIndex?: number) {
    const s = this.state;
    s.seed = genSeed();
    if (typeof packIndex === 'number') s.packIndex = packIndex;
    s.matchId += 1;
    s.isHost = true;
    s.myReady = false;
    s.oppReady = false;
    s.phase = 'lobby';
    s.me = { ...emptyStats(), mode: s.me.mode };
    s.opp = { ...emptyStats(), mode: s.opp.mode };
    s.noticeText = '新一轮 15 词已备好！双方重新选择输入法并点击准备';
    this.sendPacket('rematch', { seed: s.seed, packIndex: s.packIndex, matchId: s.matchId });
    this.notify();
  }

  updateMyProgress(stats: Partial<PkStats>) {
    const s = this.state;
    if (!s.active || (s.phase !== 'playing' && s.phase !== 'finished')) return;
    Object.assign(s.me, stats);
    this.sendPacket(s.me.finished ? 'finish' : 'progress');
  }

  finishMyRound(stats: Partial<PkStats>) {
    const s = this.state;
    s.phase = 'finished';
    Object.assign(s.me, stats, { finished: true });
    this.sendPacket('finish');
    this.notify();
  }

  leavePk() {
    this.cleanupNet();
    const s = this.state;
    s.active = false;
    s.phase = 'idle';
    s.netStatus = 'idle';
    s.roomCode = '';
    s.isHost = false;
    s.myReady = false;
    s.oppJoined = false;
    s.oppReady = false;
    s.oppId = '';
    s.noticeText = '';
    s.me = emptyStats();
    s.opp = emptyStats();
    this.notify();
  }

  destroy() {
    this.cleanupNet();
    this.listeners.clear();
  }
}
