import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidHide, useDidShow, useLoad, useShareAppMessage, useUnload } from '@tarojs/taro';
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button';
import { Send } from '@open-dy/lucide-taro';
import { useCustomNavLayout } from '@/hooks/use-custom-nav-layout';
import manifest from '@/assets/manifest.json';
import {
  formatShortDate,
  type KeyboardMode,
  type ScoreRecord,
  type SoundId,
  type ThemeId
} from '@/lib/blind-data';
import { PkClient, type PkModePref, type PkState } from '@/lib/pk-realtime';
import { NativePlayStage, type NativeRoundRecord } from '@/components/NativePlayStage';

const STORAGE_KEY = 'mangda_interest_card_records_v1';
const AUDIO_SOURCES: Record<string, string[]> = {};
for (const [key, value] of Object.entries(manifest.audio)) {
  AUDIO_SOURCES[key] = (Array.isArray(value) ? value : [value]).filter(Boolean);
}

interface AudioCtxLike {
  src: string;
  obeyMuteSwitch?: boolean;
  volume?: number;
  play?: () => void;
  stop?: () => void;
  destroy?: () => void;
  onError?: (cb: (e: unknown) => void) => void;
}

type DouyinTaroRuntime = typeof Taro & {
  vibrateShort?: (opts?: { type?: string; success?: (v: unknown) => void; fail?: (e: unknown) => void }) => void;
};

const taroRuntime = Taro as DouyinTaroRuntime;

function loadStoredRecords(): ScoreRecord[] {
  try {
    const raw = Taro.getStorageSync(STORAGE_KEY);
    if (!raw) return [];
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? (parsed as ScoreRecord[]) : [];
  } catch (err) {
    console.warn('[landing] load records fail', err);
    return [];
  }
}

function saveStoredRecords(records: ScoreRecord[]) {
  try {
    Taro.setStorageSync(STORAGE_KEY, JSON.stringify(records.slice(0, 30)));
  } catch (err) {
    console.warn('[landing] save records fail', err);
  }
}

const THEME_BG: Record<ThemeId, string> = {
  ivory: '#F6F2EA',
  violet: '#120C24',
  glacier: '#071728'
};

export default function Index() {
  const audioPoolRef = useRef<Record<string, AudioCtxLike>>({});
  const audioIdxRef = useRef<Record<string, number>>({});
  const pkRef = useRef<PkClient | null>(null);
  const pendingRef = useRef<{ open?: string; join?: string; mode?: KeyboardMode }>({});
  const actionsRef = useRef<{ onPrepare: (seed: number, pack: number) => void; onStart: () => void }>({
    onPrepare: () => {},
    onStart: () => {}
  });

  const [metrics] = useState(() => {
    let width = 375;
    let height = 667;
    let topInset = 44;
    try {
      const info = Taro.getSystemInfoSync();
      width = info.windowWidth || 375;
      height = info.windowHeight || 667;
      const status = info.statusBarHeight || 0;
      const menu = (Taro as any).getMenuButtonBoundingClientRect?.();
      if (menu && menu.height) topInset = menu.bottom + Math.max((menu.top || status) - status, 0);
      else topInset = status + 44;
    } catch (_) { /* noop */ }
    return { width, height, topInset };
  });

  const navLayout = useCustomNavLayout();
  /* Open directly into the zero-lag solo blind-typing keyboard (no extra Home detour) */
  const [screen, setScreen] = useState<'play' | 'pk' | 'board'>('play');
  const [themeId, setThemeId] = useState<ThemeId>('ivory');
  const [mode, setMode] = useState<KeyboardMode>('26');
  const [soundId, setSoundId] = useState<SoundId>('mahjong');
  const [packIdx, setPackIdx] = useState(0);
  const [vibrationLevel, setVibrationLevel] = useState(0);
  const [bgFailed, setBgFailed] = useState(false);
  const [appPaused, setAppPaused] = useState(false);
  const [, setPkTick] = useState(0);

  const [pkModePref, setPkModePref] = useState<PkModePref>('26');
  const [pkInputDigits, setPkInputDigits] = useState('');

  const [records, setRecords] = useState<ScoreRecord[]>(() => loadStoredRecords());
  const [lbFilter, setLbFilter] = useState<'all' | '26' | '9'>('all');
  const [lbSort, setLbSort] = useState<'acc' | 'time'>('acc');

  const vibrateEnabled = vibrationLevel > 0;
  const isDark = themeId !== 'ivory';

  const ping = useCallback(() => {
    setPkTick((v) => v + 1);
  }, []);

  const applyPendingOpen = useCallback((pk: PkClient) => {
    const pending = pendingRef.current;
    if (!pending.open && !pending.join) return;
    pendingRef.current = {};
    if (pending.open === 'pk' || pending.join) {
      setScreen('pk');
      if (pending.mode) pk.setMyModePref(pending.mode);
      pk.openEntry();
      if (pending.join) pk.joinRoom(pending.join);
    } else if (pending.open === 'board') {
      setScreen('board');
    } else if (pending.open === 'solo') {
      setScreen('play');
    }
  }, []);

  /* Create PK client + subscribe (flush any cold-start ?open=pk or ?pk=1234 share-invite params) */
  useEffect(() => {
    const pk = new PkClient({
      onPrepareMatch: (seed, pack) => actionsRef.current.onPrepare(seed, pack),
      onMatchStart: () => actionsRef.current.onStart()
    });
    pkRef.current = pk;
    const unsub = pk.subscribe(() => ping());
    applyPendingOpen(pk);
    return () => {
      unsub();
      pk.destroy();
      pkRef.current = null;
    };
  }, [ping, applyPendingOpen]);

  const destroyAudioPool = useCallback(() => {
    Object.values(audioPoolRef.current).forEach((ctx) => {
      try { ctx.stop?.(); ctx.destroy?.(); } catch (_) { /* noop */ }
    });
    audioPoolRef.current = {};
  }, []);

  useEffect(() => () => destroyAudioPool(), [destroyAudioPool]);

  useDidShow(() => {
    setAppPaused(false);
  });

  useDidHide(() => {
    setAppPaused(true);
    destroyAudioPool();
  });

  useUnload(() => {
    destroyAudioPool();
    const pk = pkRef.current;
    if (pk && pk.state.active) pk.leavePk();
  });

  const playSfx = useCallback((key: string) => {
    const list = AUDIO_SOURCES[key];
    if (!list?.length) return;
    // Select the next variation before allocating its audio context.
    const idx = audioIdxRef.current[key] || 0;
    const src = list[idx];
    try {
      let ctx = audioPoolRef.current[src];
      if (!ctx) {
        ctx = Taro.createInnerAudioContext() as unknown as AudioCtxLike;
        ctx.src = src;
        ctx.obeyMuteSwitch = false;
        ctx.volume = 0.85;
        ctx.onError?.((err) => console.warn('[landing] audio error', { src, err }));
        audioPoolRef.current[src] = ctx;
      }
      audioIdxRef.current[key] = (idx + 1) % list.length;
      if (list.length === 1) ctx.stop?.();
      ctx.play?.();
    } catch (err) {
      console.warn('[landing] sfx fail', key, err);
    }
  }, []);

  const vibrateAt = useCallback((level: number) => {
    if (level <= 0) return;
    if (typeof taroRuntime.vibrateShort !== 'function') return;
    try {
      taroRuntime.vibrateShort({ type: level >= 75 ? 'heavy' : level <= 25 ? 'light' : 'medium' });
    } catch (_) { /* noop */ }
  }, []);

  useLoad((params: Record<string, string | undefined>) => {
    if (!params) return;
    if (params.mode === '9' || params.mode === '26') setMode(params.mode);
    if (params.vibrate === '1') setVibrationLevel(50);
    else if (params.vibrate === '0') setVibrationLevel(0);
    if (params.theme === 'ivory' || params.theme === 'violet' || params.theme === 'glacier') {
      setThemeId(params.theme);
    }
    if (params.pk && /^\d{4}$/.test(params.pk)) {
      pendingRef.current = { open: 'pk', join: params.pk };
      setScreen('pk');
    } else if (params.open === 'pk' || params.open === 'board' || params.open === 'solo') {
      pendingRef.current = { open: params.open, mode: params.mode === '9' || params.mode === '26' ? params.mode : undefined };
      if (params.open === 'pk') setScreen('pk');
      else if (params.open === 'board') setScreen('board');
      else setScreen('play');
    }
    if (pkRef.current) applyPendingOpen(pkRef.current);
  });

  const pkState: PkState | undefined = pkRef.current?.state;

  useShareAppMessage(({ from }) => {
    if (from !== 'button') return {};
    const pk = pkRef.current;
    const room = pk && pk.state.active ? pk.state.roomCode : '';
    if (room) {
      return {
        title: `来和我实时盲打 PK！同题 15 词 · 房间号 ${room}`,
        targetType: 2,
        path: `/pages/index/index?pk=${room}`
      };
    }
    return {
      title: '无字母盲打键盘 · 26键 / 9键挑战',
      targetType: 2,
      path: `/pages/index/index?mode=${mode}&vibrate=${vibrateEnabled ? '1' : '0'}`
    };
  });

  /* PK callbacks */
  actionsRef.current.onPrepare = (_seed: number, pack: number) => {
    const pk = pkRef.current;
    if (pk) pk.resolveMyModeForMatch();
    setPackIdx(pack);
    setScreen('pk');
    ping();
  };
  actionsRef.current.onStart = () => {
    ping();
  };

  const enterPlay = useCallback(() => {
    setScreen('play');
  }, []);

  const enterPk = useCallback(() => {
    setScreen('pk');
    const pk = pkRef.current;
    if (!pk) {
      pendingRef.current = { open: 'pk', mode };
      return;
    }
    pk.setMyModePref(mode);
    pk.openEntry();
  }, [mode]);

  const backToSolo = useCallback(() => {
    pendingRef.current = {};
    setPkInputDigits('');
    const pk = pkRef.current;
    if (pk && pk.state.active) pk.leavePk();
    setScreen('play');
  }, []);

  const handleRoundFinish = useCallback((rec: NativeRoundRecord) => {
    const now = Date.now();
    const record: ScoreRecord = {
      id: `r_${now}`,
      mode: rec.mode,
      accuracy: rec.accuracy,
      durationSec: rec.durationSec,
      kps: rec.kps,
      score: rec.score,
      grade: rec.grade,
      packLabel: rec.packLabel,
      dateText: formatShortDate(now)
    };
    setRecords((prev) => {
      const merged = [record, ...prev].slice(0, 30);
      saveStoredRecords(merged);
      return merged;
    });
  }, []);

  /* PK lobby actions */
  const handlePkCreate = useCallback(() => {
    pkRef.current?.createRoom(packIdx);
  }, [packIdx]);

  const handlePkJoinKey = useCallback((d: string) => {
    if (d === '清空') setPkInputDigits('');
    else if (d === '删') setPkInputDigits((prev) => prev.slice(0, -1));
    else setPkInputDigits((prev) => (prev.length < 4 ? prev + d : prev));
  }, []);

  const handlePkJoin = useCallback((code?: string) => {
    const target = code || pkInputDigits;
    if (target.length !== 4) return;
    setPkInputDigits('');
    pkRef.current?.joinRoom(target);
  }, [pkInputDigits]);

  const handlePkMode = useCallback((pref: PkModePref) => {
    setPkModePref(pref);
    pkRef.current?.setMyModePref(pref);
  }, []);

  const filteredRecords = useMemo(() => {
    const base = lbFilter === 'all' ? records : records.filter((r) => r.mode === lbFilter);
    return base.slice().sort((a, b) => {
      if (lbSort === 'time') {
        if (a.durationSec !== b.durationSec) return a.durationSec - b.durationSec;
        return b.accuracy - a.accuracy;
      }
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.durationSec - b.durationSec;
    });
  }, [records, lbFilter, lbSort]);

  const pkActive = screen === 'pk' && !!pkState?.active;
  const pkInMatch = pkActive && (pkState?.phase === 'countdown' || pkState?.phase === 'playing' || pkState?.phase === 'finished');
  const showPlayStage = screen === 'play' || (screen === 'pk' && pkInMatch);

  /* ---- render: leaderboard ---- */
  const renderBoard = () => (
    <View className="flex flex-1 flex-col pb-2">
      <View className="mb-2 flex flex-row items-center justify-between">
        <View
          className="rounded-full px-3 py-1"
          style={{ backgroundColor: isDark ? 'rgba(15,23,42,0.82)' : 'rgba(252,248,240,0.92)', border: isDark ? '1px solid rgba(255,255,255,0.16)' : '1px solid rgba(110,101,88,0.2)' }}
          onClick={backToSolo}
        >
          <Text className={isDark ? 'text-xs font-bold text-slate-200' : 'text-xs font-bold text-stone-700'}>‹ 返回单机</Text>
        </View>
        <Text className={isDark ? 'text-base font-black text-slate-50' : 'text-base font-black text-slate-900'}>个人盲打成绩榜</Text>
        <Text className={isDark ? 'text-xs text-slate-400' : 'text-xs font-semibold text-stone-500'}>{`共 ${filteredRecords.length} 条`}</Text>
      </View>
      <View
        className="flex flex-1 flex-col rounded-2xl p-3.5"
        style={{ backgroundColor: isDark ? 'rgba(15,23,42,0.82)' : 'rgba(252,248,240,0.92)', border: isDark ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(110,101,88,0.18)' }}
      >
        <View className="mb-3 flex flex-row flex-wrap items-center justify-between gap-2">
          <View className="flex flex-row gap-1.5">
            {(['all', '26', '9'] as const).map((f) => (
              <View
                key={f}
                className={lbFilter === f ? 'rounded-full bg-slate-900 px-3 py-1' : isDark ? 'rounded-full bg-white/10 px-3 py-1' : 'rounded-full border border-stone-400/40 bg-stone-100/90 px-3 py-1'}
                onClick={() => setLbFilter(f)}
              >
                <Text className={lbFilter === f ? 'text-xs font-bold text-amber-50' : isDark ? 'text-xs text-slate-300' : 'text-xs font-medium text-stone-700'}>
                  {f === 'all' ? '全部' : `${f}键`}
                </Text>
              </View>
            ))}
          </View>
          <View className="flex flex-row gap-1.5">
            <View
              className={lbSort === 'acc' ? 'rounded-full px-3 py-1' : isDark ? 'rounded-full bg-white/10 px-3 py-1' : 'rounded-full border border-stone-400/40 bg-stone-100/90 px-3 py-1'}
              style={lbSort === 'acc' ? { backgroundColor: '#B87328' } : undefined}
              onClick={() => setLbSort('acc')}
            >
              <Text className={lbSort === 'acc' ? 'text-xs font-bold text-white' : isDark ? 'text-xs text-slate-300' : 'text-xs font-medium text-stone-700'}>准确率高</Text>
            </View>
            <View
              className={lbSort === 'time' ? 'rounded-full px-3 py-1' : isDark ? 'rounded-full bg-white/10 px-3 py-1' : 'rounded-full border border-stone-400/40 bg-stone-100/90 px-3 py-1'}
              style={lbSort === 'time' ? { backgroundColor: '#B87328' } : undefined}
              onClick={() => setLbSort('time')}
            >
              <Text className={lbSort === 'time' ? 'text-xs font-bold text-white' : isDark ? 'text-xs text-slate-300' : 'text-xs font-medium text-stone-700'}>用时最快</Text>
            </View>
          </View>
        </View>

        {filteredRecords.length === 0 ? (
          <View className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <Text className={isDark ? 'block text-sm font-bold text-slate-300' : 'block text-sm font-bold text-stone-700'}>还没有完赛记录</Text>
            <Text className={isDark ? 'mt-1 block text-xs text-slate-400' : 'mt-1 block text-xs text-stone-500'}>打完一整轮 15 词，成绩会自动记入排行榜</Text>
            <Button className="mt-4 rounded-xl bg-slate-900 px-6 text-amber-50" onClick={enterPlay}>
              去打一轮 15 词
            </Button>
          </View>
        ) : (
          <View className="flex flex-col gap-2">
            {filteredRecords.slice(0, 10).map((rec, idx) => (
              <View
                key={rec.id}
                className={isDark ? 'flex flex-row items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5' : 'flex flex-row items-center justify-between rounded-2xl border border-stone-900/10 bg-white/85 px-3 py-2.5'}
              >
                <View className="flex flex-row items-center gap-2.5">
                  <View className={idx < 3 ? 'flex h-7 w-7 items-center justify-center rounded-full' : 'flex h-7 w-7 items-center justify-center rounded-full bg-stone-500/15'} style={idx < 3 ? { backgroundColor: 'rgba(222,156,88,0.24)' } : undefined}>
                    <Text className={idx < 3 ? 'text-xs font-black' : isDark ? 'text-xs font-bold text-slate-300' : 'text-xs font-bold text-stone-600'} style={idx < 3 ? { color: '#9A5B13' } : undefined}>
                      {`${idx + 1}`}
                    </Text>
                  </View>
                  <View>
                    <Text className={isDark ? 'block text-sm font-bold text-slate-100' : 'block text-sm font-bold text-slate-900'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {`${rec.mode}键 · ${rec.accuracy}% · ${rec.durationSec.toFixed(1)}s`}
                    </Text>
                    <Text className={isDark ? 'block text-xs text-slate-400' : 'block text-xs text-stone-500'}>
                      {`${rec.packLabel} · ${rec.kps}键/秒 · ${rec.dateText}`}
                    </Text>
                  </View>
                </View>
                <View className="text-right">
                  <Text className="block text-sm font-extrabold" style={{ color: '#B87328', fontVariantNumeric: 'tabular-nums' }}>{`${rec.score}分`}</Text>
                  <Text className={isDark ? 'block text-xs text-slate-400' : 'block text-xs text-stone-500'}>{`${rec.grade}级`}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );

  /* ---- render: PK lobby ---- */
  const renderPkLobby = () => {
    const st = pkState;
    const inRoom = !!st?.roomCode;
    const netDot = st?.netStatus === 'connected' ? '#16a34a' : st?.netStatus === 'reconnecting' || st?.netStatus === 'connecting' ? '#d97706' : '#94a3b8';
    const cardBg = isDark ? 'rgba(15,23,42,0.82)' : 'rgba(252,248,240,0.92)';
    const cardBorder = isDark ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(110,101,88,0.18)';
    return (
      <View className="flex flex-1 flex-col pb-2">
        <View className="mb-2 flex flex-row items-center justify-between">
          <View
            className="rounded-full px-3 py-1"
            style={{ backgroundColor: cardBg, border: cardBorder }}
            onClick={backToSolo}
          >
            <Text className={isDark ? 'text-xs font-bold text-slate-200' : 'text-xs font-bold text-stone-700'}>‹ 返回单机</Text>
          </View>
          <Text className={isDark ? 'text-base font-black text-slate-50' : 'text-base font-black text-slate-900'}>⚔️ 双人实时 PK</Text>
          <Text className={isDark ? 'text-xs font-bold text-slate-300' : 'text-xs font-bold text-stone-600'}>{inRoom ? `房间 ${st?.roomCode}` : ' '}</Text>
        </View>

        {!inRoom ? (
          <View className="flex flex-1 flex-col gap-2.5">
            <View className="rounded-2xl p-3.5" style={{ backgroundColor: isDark ? 'rgba(184,115,40,0.20)' : 'rgba(253,246,232,0.94)', border: '2px solid #C78322' }}>
              <Text className={isDark ? 'block text-base font-black text-slate-50' : 'block text-base font-black text-slate-900'}>实时同题对战</Text>
              <Text className={isDark ? 'mt-1 block text-xs leading-5 text-slate-300' : 'mt-1 block text-xs leading-5 text-stone-600'}>
                创建房间生成 4 位房号，好友输入房号加入；双方都准备后同步倒计时，盲打完全相同的 15 词，按准确率 + 速度实时分胜负。
              </Text>
              <View className="mt-3 rounded-xl bg-slate-900 py-3 text-center" onClick={handlePkCreate}>
                <Text className="text-sm font-black text-amber-50">创建房间 立即开战 →</Text>
              </View>
            </View>

            <View className="rounded-2xl p-3.5" style={{ backgroundColor: cardBg, border: cardBorder }}>
              <Text className={isDark ? 'mb-2 block text-center text-xs font-bold text-slate-300' : 'mb-2 block text-center text-xs font-bold text-stone-700'}>
                或输入好友的 4 位房间号加入
              </Text>
              <View className="mb-3 flex flex-row justify-center gap-2.5">
                {[0, 1, 2, 3].map((idx) => (
                  <View
                    key={idx}
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={pkInputDigits[idx]
                      ? { border: '2px solid #B87328', backgroundColor: '#FFFBEB' }
                      : isDark
                        ? { border: '1.5px solid rgba(255,255,255,0.24)', backgroundColor: 'rgba(15,23,42,0.80)' }
                        : { border: '1.5px solid rgba(110,101,88,0.42)', backgroundColor: 'rgba(255,253,248,0.94)' }}
                  >
                    <Text className="text-xl font-black text-slate-900">{pkInputDigits[idx] || ''}</Text>
                  </View>
                ))}
              </View>
              <View className="grid grid-cols-3 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '删'].map((d) => (
                  <View
                    key={d}
                    className={isDark ? 'rounded-xl border border-white/15 py-2 text-center' : 'rounded-xl border border-stone-400/50 py-2 text-center'}
                    style={isDark ? { backgroundColor: 'rgba(51,65,85,0.85)' } : { backgroundImage: 'linear-gradient(to bottom, #FFFFFF, #EFEAE0)', boxShadow: '0 2px 0 rgba(155,140,118,0.5)' }}
                    onClick={() => handlePkJoinKey(d)}
                  >
                    <Text className={isDark ? 'text-sm font-black text-slate-100' : 'text-sm font-black text-slate-800'}>{d}</Text>
                  </View>
                ))}
              </View>
              <View
                className={pkInputDigits.length === 4 ? 'mt-3 rounded-xl bg-slate-900 py-2.5 text-center' : 'mt-3 rounded-xl py-2.5 text-center'}
                style={pkInputDigits.length === 4 ? undefined : { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(120,105,85,0.14)' }}
                onClick={() => handlePkJoin()}
              >
                <Text className={pkInputDigits.length === 4 ? 'text-sm font-bold text-amber-50' : isDark ? 'text-sm font-semibold text-slate-400' : 'text-sm font-semibold text-stone-500'}>
                  {pkInputDigits.length === 4 ? `加入房间 ${pkInputDigits} →` : '请输入 4 位房间号'}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="flex flex-1 flex-col gap-2.5">
            <View className="rounded-2xl p-4" style={{ backgroundColor: cardBg, border: cardBorder }}>
              <View className="flex flex-row items-center justify-between">
                <Text className={isDark ? 'text-xs font-semibold text-slate-300' : 'text-xs font-semibold text-stone-600'}>房间号</Text>
                <View className="flex flex-row items-center gap-1.5">
                  <View className="h-2 w-2 rounded-full" style={{ backgroundColor: netDot }} />
                  <Text className={isDark ? 'text-xs text-slate-300' : 'text-xs text-stone-600'}>
                    {st?.netStatus === 'connected' ? '已连接' : st?.netStatus === 'reconnecting' ? '重连中' : '连接中'}
                  </Text>
                </View>
              </View>
              <Text className={isDark ? 'mt-1 block text-center text-5xl font-black tracking-widest text-slate-50' : 'mt-1 block text-center text-5xl font-black tracking-widest text-slate-900'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {st?.roomCode}
              </Text>
              <View className="mt-2 flex flex-row justify-center gap-2">
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: st?.oppJoined ? 'rgba(22,163,74,0.16)' : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(120,105,85,0.12)' }}>
                  <Text className={st?.oppJoined ? 'text-xs font-bold text-emerald-700' : isDark ? 'text-xs text-slate-400' : 'text-xs text-stone-500'}>
                    {st?.oppJoined ? '对手已进入房间' : '等待对手加入…'}
                  </Text>
                </View>
                <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(120,105,85,0.12)' }}>
                  <Text className={isDark ? 'text-xs text-slate-300' : 'text-xs text-stone-600'}>
                    {st?.oppModePref === '9' ? '对手选 9 键' : st?.oppModePref === 'random' ? '对手选随机' : '对手选 26 键'}
                  </Text>
                </View>
              </View>
            </View>

            <View className="rounded-2xl p-3.5" style={{ backgroundColor: cardBg, border: cardBorder }}>
              <Text className={isDark ? 'mb-2 block text-xs font-bold text-slate-300' : 'mb-2 block text-xs font-bold text-stone-700'}>选择本局输入法（改选后需重新准备）</Text>
              <View className="flex flex-row gap-2">
                {([
                  { id: '26', label: '26 键' },
                  { id: '9', label: '9 键' },
                  { id: 'random', label: '随机输入法' }
                ] as const).map((opt) => {
                  const selected = (st?.myModePref || pkModePref) === opt.id;
                  return (
                    <View
                      key={opt.id}
                      className={selected ? 'flex-1 rounded-xl bg-slate-900 py-2 text-center' : 'flex-1 rounded-xl py-2 text-center'}
                      style={selected ? undefined : { border: cardBorder, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(232,225,212,0.65)' }}
                      onClick={() => handlePkMode(opt.id)}
                    >
                      <Text className={selected ? 'whitespace-nowrap text-xs font-bold text-amber-50' : isDark ? 'whitespace-nowrap text-xs font-semibold text-slate-200' : 'whitespace-nowrap text-xs font-semibold text-stone-700'}>
                        {opt.label}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View
                className="mt-3 rounded-2xl py-3 text-center"
                style={{ backgroundColor: st?.myReady ? '#16a34a' : '#B87328' }}
                onClick={() => pkRef.current?.toggleReady()}
              >
                <Text className="text-sm font-black text-white">
                  {st?.myReady ? '已准备 · 等对手就绪（点击可取消）' : '确认准备'}
                </Text>
              </View>
              <Text className={isDark ? 'mt-2 block text-center text-xs leading-5 text-slate-300' : 'mt-2 block text-center text-xs leading-5 text-stone-600'}>
                {st?.noticeText || '双方都点准备后自动 3-2-1 倒计时开局'}
              </Text>
            </View>

            <View className="flex flex-row gap-2">
              <Button openType="share" className="flex-1 rounded-xl bg-slate-900 py-2.5 text-amber-50">
                <Send size={13} color="#FAF6EE" strokeWidth={2.2} />
                <Text className="ml-1.5 text-xs font-bold text-amber-50">邀请好友加入房间</Text>
              </Button>
              <View className="flex-1 rounded-xl py-2.5 text-center" style={{ backgroundColor: cardBg, border: cardBorder }} onClick={backToSolo}>
                <Text className={isDark ? 'text-xs font-bold text-slate-200' : 'text-xs font-bold text-stone-700'}>离开房间</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  const wideView = metrics.width >= 560;
  /* 宽屏预览时给完整游戏一个更大的居中窗口：按视口高度取宽，键盘仍由
     同一比例系数等比缩放（26键 11.53u / 9键 4.74u），不会变形。 */
  const frameWidth = Math.min(520, Math.max(390, Math.round(metrics.height * 0.56)));
  const frameZoom = wideView ? frameWidth / metrics.width : 1;
  const frameLeft = wideView ? Math.round((metrics.width - frameWidth) / 2) : 0;
  const frameInnerH = wideView ? Math.ceil(metrics.height / frameZoom) : metrics.height;

  const stageKey = pkInMatch ? `pk-${pkState?.matchId || 0}-${pkState?.seed || 0}` : 'solo';

  return (
    <View className="relative flex w-full flex-col overflow-x-hidden" style={{ backgroundColor: THEME_BG[themeId], minHeight: '100vh', paddingTop: `${navLayout.paddingTop}px` }}>
      {!bgFailed && manifest.bgIvory ? (
        <Image
          src={manifest.bgIvory}
          mode="aspectFill"
          className="fixed inset-0 h-full w-full"
          style={{ opacity: isDark ? 0.34 : 0.92 }}
          onError={() => setBgFailed(true)}
        />
      ) : null}

      {showPlayStage ? (
        <NativePlayStage
          key={stageKey}
          width={wideView ? frameWidth : metrics.width}
          height={metrics.height}
          viewportWidth={metrics.width}
          desktopMode={wideView}
          offsetLeft={frameLeft}
          topInset={navLayout.paddingTop || metrics.topInset}
          themeId={themeId}
          mode={mode}
          packIdx={packIdx}
          soundId={soundId}
          vibrationLevel={vibrationLevel}
          pk={pkRef.current}
          pkState={pkState}
          pkMatch={pkInMatch}
          paused={appPaused}
          onThemeChange={setThemeId}
          onModeChange={setMode}
          onPackChange={setPackIdx}
          onSoundChange={setSoundId}
          onVibrationChange={setVibrationLevel}
          onSfx={playSfx}
          onVibrate={vibrateAt}
          onOpenPk={enterPk}
          onExitPk={backToSolo}
          onOpenBoard={() => setScreen('board')}
          onFinish={handleRoundFinish}
        />
      ) : wideView ? (
        <View
          style={{
            position: 'fixed',
            left: `${frameLeft}px`,
            top: '0px',
            width: `${frameWidth}px`,
            height: `${metrics.height}px`,
            overflowY: 'auto',
            overflowX: 'hidden',
            zIndex: 10
          }}
        >
          <View
            style={{
              width: `${metrics.width}px`,
              minHeight: `${frameInnerH}px`,
              transform: `scale(${frameZoom})`,
              transformOrigin: 'top left'
            }}
          >
            <ScrollView scrollY style={{ width: `${metrics.width}px`, height: `${frameInnerH}px` }}>
              <View
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  width: `${metrics.width}px`,
                  minHeight: `${frameInnerH}px`,
                  paddingTop: `${Math.round(62 / frameZoom)}px`
                }}
              >
                <View className="relative z-10 flex w-full flex-1 flex-col px-4 pb-6">
                  {screen === 'board' ? renderBoard() : null}
                  {screen === 'pk' ? renderPkLobby() : null}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      ) : (
        <View className="relative z-10 flex w-full flex-1 flex-col px-4 pb-4">
          {screen === 'board' ? renderBoard() : null}
          {screen === 'pk' ? renderPkLobby() : null}
        </View>
      )}
    </View>
  );
}
