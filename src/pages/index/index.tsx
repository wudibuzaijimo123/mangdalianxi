import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidHide, useDidShow, useLoad, useShareAppMessage, useUnload } from '@tarojs/taro';
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button';
import { useCustomNavLayout } from '@/hooks/use-custom-nav-layout';
import manifest from '@/assets/manifest.json';
import {
  formatShortDate,
  type KeyboardMode,
  type ScoreRecord,
  type SoundId,
  type ThemeId
} from '@/lib/blind-data';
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
  const [screen, setScreen] = useState<'play' | 'board'>('play');
  const [themeId, setThemeId] = useState<ThemeId>('ivory');
  const [mode, setMode] = useState<KeyboardMode>('26');
  const [soundId, setSoundId] = useState<SoundId>('mahjong');
  const [packIdx, setPackIdx] = useState(0);
  const [vibrationLevel, setVibrationLevel] = useState(0);
  const [bgFailed, setBgFailed] = useState(false);
  const [appPaused, setAppPaused] = useState(false);
  const [records, setRecords] = useState<ScoreRecord[]>(() => loadStoredRecords());
  const [lbFilter, setLbFilter] = useState<'all' | '26' | '9'>('all');
  const [lbSort, setLbSort] = useState<'acc' | 'time'>('acc');

  const vibrateEnabled = vibrationLevel > 0;
  const isDark = themeId !== 'ivory';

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
    if (params.open === 'board') setScreen('board');
    else if (params.open === 'solo') setScreen('play');
  });

  useShareAppMessage(({ from }) => {
    if (from !== 'button') return {};
    return {
      title: '无字母盲打键盘 · 26键 / 9键挑战',
      targetType: 2,
      path: `/pages/index/index?mode=${mode}&vibrate=${vibrateEnabled ? '1' : '0'}`
    };
  });

  const enterPlay = useCallback(() => {
    setScreen('play');
  }, []);

  const backToSolo = useCallback(() => {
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

  const showPlayStage = screen === 'play';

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

  const wideView = metrics.width >= 560;
  /* 宽屏预览时给完整游戏一个更大的居中窗口：按视口高度取宽，键盘仍由
     同一比例系数等比缩放（26键 11.53u / 9键 4.74u），不会变形。 */
  const frameWidth = Math.min(520, Math.max(390, Math.round(metrics.height * 0.56)));
  const frameZoom = wideView ? frameWidth / metrics.width : 1;
  const frameLeft = wideView ? Math.round((metrics.width - frameWidth) / 2) : 0;
  const frameInnerH = wideView ? Math.ceil(metrics.height / frameZoom) : metrics.height;

  const stageKey = 'solo';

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
          paused={appPaused}
          onThemeChange={setThemeId}
          onModeChange={setMode}
          onPackChange={setPackIdx}
          onSoundChange={setSoundId}
          onVibrationChange={setVibrationLevel}
          onSfx={playSfx}
          onVibrate={vibrateAt}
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
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      ) : (
        <View className="relative z-10 flex w-full flex-1 flex-col px-4 pb-4">
          {screen === 'board' ? renderBoard() : null}
        </View>
      )}
    </View>
  );
}
