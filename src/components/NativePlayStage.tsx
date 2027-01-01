import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Taro from '@tarojs/taro';
import { Text, View } from '@tarojs/components';
import { Input } from '@open-dy/vibecoding-sdk-taro/ui/input';
import {
  QWERTY_ROWS,
  ROUND_SIZE,
  SOUNDS,
  T9_ROWS,
  THEMES,
  WORD_PACKS,
  classifyKeyHit,
  computeCompositeScore,
  computeGrade,
  getTargetSequence,
  shuffleWords,
  type HitKind,
  type KeyboardMode,
  type SoundId,
  type ThemeId,
  type TypedKey,
  type WordItem
} from '@/lib/blind-data';
import type { PkClient, PkState } from '@/lib/pk-realtime';

export interface NativeRoundRecord {
  mode: KeyboardMode;
  accuracy: number;
  durationSec: number;
  kps: number;
  score: number;
  grade: string;
  packLabel: string;
}

export interface NativePlayStageProps {
  width: number;
  height: number;
  viewportWidth: number;
  desktopMode: boolean;
  offsetLeft: number;
  topInset: number;
  themeId: ThemeId;
  mode: KeyboardMode;
  packIdx: number;
  soundId: SoundId;
  vibrationLevel: number;
  pk: PkClient | null;
  pkState?: PkState;
  pkMatch: boolean;
  paused?: boolean;
  onThemeChange: (id: ThemeId) => void;
  onModeChange: (m: KeyboardMode) => void;
  onPackChange: (idx: number) => void;
  onSoundChange: (id: SoundId) => void;
  onVibrationChange: (level: number) => void;
  onSfx: (key: string) => void;
  onVibrate: (level: number) => void;
  onOpenPk: () => void;
  onExitPk: () => void;
  onOpenBoard: () => void;
  onFinish: (rec: NativeRoundRecord) => void;
}

interface FlashEntry {
  targetId?: string;
  kind: HitKind | 'bs';
  until: number;
}

interface ScorePopup {
  id: number;
  kid: string;
  text: string;
  color: string;
}

interface Palette {
  panel: string;
  border: string;
  text: string;
  sub: string;
  accent: string;
  accentDeep: string;
  btnBg: string;
  btnText: string;
  keyBorder: string;
  keyShadow: string;
  keyTop: string;
  kbTray: string;
  track: string;
  soft: string;
  good: string;
  blue: string;
  isDark: boolean;
}

function getPalette(theme: ThemeId): Palette {
  if (theme === 'ivory') {
    return {
      panel: 'rgba(252,248,240,0.94)',
      border: 'rgba(110,101,88,0.22)',
      text: '#1c1917',
      sub: '#57534e',
      accent: '#C78322',
      accentDeep: '#9A5B13',
      btnBg: '#1e293b',
      btnText: '#FEF3C7',
      keyBorder: 'rgba(130,118,98,0.34)',
      keyShadow: '0 3px 0 rgba(155,140,118,0.62)',
      keyTop: '#FCFAF5',
      kbTray: 'rgba(228,220,206,0.94)',
      track: 'rgba(120,105,85,0.16)',
      soft: 'rgba(232,225,212,0.72)',
      good: '#15803d',
      blue: '#1d4ed8',
      isDark: false
    };
  }
  const violet = theme === 'violet';
  return {
    panel: violet ? 'rgba(24,18,48,0.88)' : 'rgba(8,26,42,0.88)',
    border: 'rgba(255,255,255,0.16)',
    text: '#f8fafc',
    sub: '#cbd5e1',
    accent: '#F3C58B',
    accentDeep: '#F3C58B',
    btnBg: '#F3C58B',
    btnText: '#1f2937',
    keyBorder: 'rgba(255,255,255,0.16)',
    keyShadow: '0 3px 0 rgba(6,4,18,0.84)',
    keyTop: violet ? '#4a3a88' : '#1f4a68',
    kbTray: 'rgba(15,23,42,0.88)',
    track: 'rgba(255,255,255,0.14)',
    soft: 'rgba(255,255,255,0.09)',
    good: '#4ade80',
    blue: '#93c5fd',
    isDark: true
  };
}

const VIB_STEPS = [0, 25, 50, 75, 100];

function vibShortLabel(lv: number): string {
  if (lv <= 0) return '振关';
  if (lv <= 25) return '振弱';
  if (lv <= 50) return '振中';
  if (lv <= 75) return '振强';
  return '振极';
}

/* Isolated timer component so ticking every 200ms NEVER re-renders the keyboard or word slots! */
const LiveTimer = memo(function LiveTimer({
  startMs,
  frozenSec,
  paused,
  color
}: {
  startMs: number;
  frozenSec: number | null;
  paused: boolean;
  color: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startMs <= 0 || frozenSec !== null || paused) return undefined;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [startMs, frozenSec, paused]);
  const sec = frozenSec !== null ? frozenSec : startMs > 0 ? Math.max(0, (now - startMs) / 1000) : 0;
  return (
    <Text style={{ fontSize: '14px', fontWeight: '800', color, fontVariantNumeric: 'tabular-nums' }}>
      {`用时 ${sec.toFixed(1)}s`}
    </Text>
  );
});

type KeyVisualState = 'idle' | 'hit' | 'near' | 'miss' | 'target';
type SlotVisualState = 'empty' | 'cur' | 'hit' | 'near' | 'miss';

interface KeyCapProps {
  kid: string;
  width: number;
  height: number;
  marginRight: number;
  radius: number;
  state: KeyVisualState;
  p: Palette;
  align: 'center' | 'bottom';
  padBottom: number;
  homeBarW: number;
  homeBarH: number;
  onTouchStart: (kid: string) => void;
  onClick: (kid: string) => void;
}

/* Memoized keycap: during rapid typing only the pressed key and the hint key re-render. */
const KeyCap = memo(function KeyCap(props: KeyCapProps) {
  const {
    kid, width, height, marginRight, radius, state, p,
    align, padBottom, homeBarW, homeBarH, onTouchStart, onClick
  } = props;
  let bg = p.keyTop;
  let border = `1px solid ${p.keyBorder}`;
  let shadow = p.keyShadow;
  let offsetY = 0;
  if (state === 'hit') {
    bg = '#bbf7d0'; border = '2px solid #16a34a'; shadow = 'none'; offsetY = 2;
  } else if (state === 'near') {
    bg = '#fde68a'; border = '2px solid #b45309'; shadow = 'none'; offsetY = 2;
  } else if (state === 'miss') {
    bg = '#fecaca'; border = '2px solid #dc2626'; shadow = 'none'; offsetY = 2;
  } else if (state === 'target') {
    bg = '#ecfdf5'; border = '2px dashed #16a34a';
  }
  return (
    <View
      data-kid={kid}
      onTouchStart={() => onTouchStart(kid)}
      onClick={() => onClick(kid)}
      hoverClass="kb-key-hover"
      hoverStartTime={0}
      hoverStayTime={60}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        marginRight: `${marginRight}px`,
        flexShrink: 0,
        borderRadius: `${radius}px`,
        backgroundColor: bg,
        border,
        boxShadow: shadow,
        transform: offsetY ? `translateY(${offsetY}px)` : undefined,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: align === 'bottom' ? 'flex-end' : 'center',
        justifyContent: 'center',
        paddingBottom: padBottom > 0 ? `${padBottom}px` : undefined
      }}
    >
      {homeBarW > 0 ? (
        <View
          style={{
            width: `${homeBarW}px`,
            height: `${homeBarH}px`,
            borderRadius: '1.25px',
            backgroundColor: p.isDark ? '#cbd5e1' : '#8c8374'
          }}
        />
      ) : null}
    </View>
  );
});

interface BackspaceCapProps {
  width: number;
  height: number;
  marginLeft: number;
  radius: number;
  active: boolean;
  p: Palette;
  fontSize: number;
  onTouchStart: (kid: string) => void;
  onClick: (kid: string) => void;
}

const BackspaceCap = memo(function BackspaceCap(props: BackspaceCapProps) {
  const { width, height, marginLeft, radius, active, p, fontSize, onTouchStart, onClick } = props;
  return (
    <View
      data-kid="backspace"
      onTouchStart={() => onTouchStart('backspace')}
      onClick={() => onClick('backspace')}
      hoverClass="kb-key-hover"
      hoverStartTime={0}
      hoverStayTime={60}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        marginLeft: `${marginLeft}px`,
        flexShrink: 0,
        borderRadius: `${radius}px`,
        backgroundColor: active ? '#fde68a' : '#E9C787',
        border: '1px solid rgba(166,108,48,0.52)',
        boxShadow: active ? 'none' : p.keyShadow,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box'
      }}
    >
      <Text style={{ fontSize: `${fontSize}px`, fontWeight: '700', color: '#2B1F0A' }}>⌫</Text>
    </View>
  );
});

interface SlotCellProps {
  width: number;
  height: number;
  marginRight: number;
  state: SlotVisualState;
  ch: string;
  p: Palette;
}

/* Memoized input slot: only the slot just typed / current cursor slot re-renders. */
const SlotCell = memo(function SlotCell(props: SlotCellProps) {
  const { width, height, marginRight, state, ch, p } = props;
  let bg = p.soft;
  let border = `1px solid ${p.border}`;
  let tc = p.text;
  if (state === 'hit') {
    bg = 'rgba(22,163,74,0.16)'; border = '1.5px solid #15803D'; tc = p.isDark ? '#86efac' : '#15803d';
  } else if (state === 'near') {
    bg = 'rgba(222,156,88,0.22)'; border = '1.5px solid #B87328'; tc = p.isDark ? '#fcd34d' : '#92400e';
  } else if (state === 'miss') {
    bg = 'rgba(220,38,38,0.14)'; border = '1.5px solid #DC2626'; tc = p.isDark ? '#fca5a5' : '#b91c1c';
  } else if (state === 'cur') {
    bg = p.isDark ? 'rgba(243,197,139,0.16)' : 'rgba(255,242,214,0.94)';
    border = '2px solid #B87328';
  }
  return (
    <View
      style={{
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: '6px',
        marginRight: `${marginRight}px`,
        backgroundColor: bg,
        border,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box'
      }}
    >
      <Text style={{ fontSize: '13px', fontWeight: '800', color: tc }}>{ch}</Text>
    </View>
  );
});

const SENTINEL_A = ' ';
const SENTINEL_B = '\u00A0';

export function NativePlayStage(props: NativePlayStageProps) {
  const {
    width,
    height,
    viewportWidth,
    desktopMode,
    offsetLeft,
    topInset,
    themeId,
    mode,
    packIdx,
    soundId,
    vibrationLevel,
    pk,
    pkState,
    pkMatch,
    paused = false,
    onThemeChange,
    onModeChange,
    onPackChange,
    onSoundChange,
    onVibrationChange,
    onSfx,
    onVibrate,
    onOpenPk,
    onExitPk,
    onOpenBoard,
    onFinish
  } = props;

  const p = useMemo(() => getPalette(themeId), [themeId]);
  const compact = height < 720;

  /* Round state (in refs + minimal React state for instant zero-lag native key taps) */
  const [deck, setDeck] = useState<WordItem[]>(() =>
    shuffleWords(pkMatch && pkState ? pkState.packIndex : packIdx, pkMatch && pkState?.seed ? pkState.seed : undefined)
  );
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState<TypedKey[]>([]);
  const [wordsDone, setWordsDone] = useState(0);
  const [totalKeys, setTotalKeys] = useState(0);
  const [perfectKeys, setPerfectKeys] = useState(0);
  const [startMs, setStartMs] = useState(() => (pkMatch && pkState?.phase === 'playing' ? Date.now() : 0));
  const [complete, setComplete] = useState(false);
  const [endStats, setEndStats] = useState<{ sec: number; acc: number; kps: number; score: number; grade: string }>({
    sec: 0,
    acc: 100,
    kps: 0,
    score: 0,
    grade: 'S'
  });
  const [feedback, setFeedback] = useState(() => (pkMatch ? '准备倒计时后立即盲打 15 词' : '直接盲按下方空白键盘开打'));
  const [feedbackKind, setFeedbackKind] = useState<'idle' | HitKind>('idle');
  /* Multi-key flash map: rapid taps in the same frame all keep their highlight. */
  const [flashMap, setFlashMap] = useState<Record<string, FlashEntry>>({});
  const [popups, setPopups] = useState<ScorePopup[]>([]);

  const wordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popupSeqRef = useRef(0);
  const comboRef = useRef(0);
  const lastTouchAtRef = useRef(0);
  const prevMatchKeyRef = useRef('');
  /* 原生键盘级容错：托盘矩形缓存 + 当前触摸的命中记录 + 最近飘字 id。 */
  const kbTrayRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const activeTouchRef = useRef<{
    id: number;
    kid: string;
    typedLen: number;
    startAt: number;
    kind: HitKind | 'bs';
    snapshot: { combo: number; total: number; perfect: number };
    popupId: number;
  } | null>(null);
  const lastPopupIdRef = useRef(0);

  /* Keep mutable mirror ref so rapid-fire touch taps / physical keys never read stale closure state */
  const stateRef = useRef({
    deck,
    wordIdx,
    typed,
    wordsDone,
    totalKeys,
    perfectKeys,
    startMs,
    complete,
    mode,
    soundId,
    vibrationLevel,
    packIdx,
    pkMatch,
    pkPhase: pkState?.phase || 'idle'
  });
  stateRef.current = {
    deck,
    wordIdx,
    typed,
    wordsDone,
    totalKeys,
    perfectKeys,
    startMs,
    complete,
    mode,
    soundId,
    vibrationLevel,
    packIdx,
    pkMatch,
    pkPhase: pkState?.phase || 'idle'
  };

  const clearTimers = useCallback(() => {
    if (wordTimerRef.current) {
      clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const resetRound = useCallback((nextPackIdx?: number, seed?: number) => {
    clearTimers();
    const targetPack = typeof nextPackIdx === 'number' ? nextPackIdx : stateRef.current.packIdx;
    const nextDeck = shuffleWords(targetPack, seed);
    stateRef.current.deck = nextDeck;
    stateRef.current.wordIdx = 0;
    stateRef.current.typed = [];
    stateRef.current.wordsDone = 0;
    stateRef.current.totalKeys = 0;
    stateRef.current.perfectKeys = 0;
    stateRef.current.startMs = 0;
    stateRef.current.complete = false;
    setDeck(nextDeck);
    setWordIdx(0);
    setTyped([]);
    setWordsDone(0);
    setTotalKeys(0);
    setPerfectKeys(0);
    setStartMs(0);
    setComplete(false);
    setFlashMap({});
    setPopups([]);
    comboRef.current = 0;
    lastPopupIdRef.current = 0;
    activeTouchRef.current = null;
    setFeedbackKind('idle');
    setFeedback(seed ? 'PK 同题 15 词已就绪 · 倒计时结束即开打' : '直接盲按下方空白键盘开打');
  }, [clearTimers]);

  /* Sync PK match seed & start transition */
  const pkSeed = pkState?.seed || 0;
  const pkMatchId = pkState?.matchId || 0;
  const pkPackIndex = pkState?.packIndex ?? packIdx;
  const pkPhase = pkState?.phase || 'idle';

  useEffect(() => {
    if (!pkMatch) {
      prevMatchKeyRef.current = '';
      return;
    }
    const key = `${pkMatchId}:${pkSeed}:${pkPackIndex}`;
    if (pkSeed > 0 && prevMatchKeyRef.current !== key) {
      prevMatchKeyRef.current = key;
      resetRound(pkPackIndex, pkSeed);
      if (pkState?.me?.mode === '9' || pkState?.me?.mode === '26') {
        onModeChange(pkState.me.mode);
      }
    }
  }, [pkMatch, pkMatchId, pkSeed, pkPackIndex, pkState?.me?.mode, onModeChange, resetRound]);

  useEffect(() => {
    if (pkMatch && pkPhase === 'playing' && stateRef.current.startMs === 0 && !stateRef.current.complete) {
      const now = Date.now();
      stateRef.current.startMs = now;
      setStartMs(now);
      setFeedback('开打！别让对手追上');
      setFeedbackKind('idle');
    }
  }, [pkMatch, pkPhase]);

  const showKeyFlash = useCallback((id: string, kind: HitKind | 'bs', targetId?: string, ms = 320) => {
    const until = Date.now() + ms;
    /* Functional update merges presses that arrive before the bridge paints. */
    setFlashMap((prev) => ({ ...prev, [id]: { kind, targetId, until } }));
    setTimeout(() => {
      const now = Date.now();
      setFlashMap((prev) => {
        let changed = false;
        const next: Record<string, FlashEntry> = {};
        Object.keys(prev).forEach((k) => {
          if (prev[k].until > now) next[k] = prev[k];
          else changed = true;
        });
        return changed ? next : prev;
      });
    }, ms + 24);
  }, []);

  const triggerSoundAndVib = useCallback((hitKind: HitKind | 'bs') => {
    /* Run after the frame's visual update so audio/vibration never delay key feedback. */
    setTimeout(() => {
      const s = stateRef.current;
      if (hitKind === 'bs') {
        onSfx('backspace');
        if (s.vibrationLevel > 0) onVibrate(Math.max(15, Math.round(s.vibrationLevel * 0.7)));
        return;
      }
      onSfx(s.soundId);
      if (s.vibrationLevel > 0) {
        const lv = hitKind === 'miss' ? Math.min(100, s.vibrationLevel + 15) : s.vibrationLevel;
        onVibrate(lv);
      }
    }, 0);
  }, [onSfx, onVibrate]);

  const pressBackspace = useCallback(() => {
    const s = stateRef.current;
    if (s.complete || wordTimerRef.current) return;
    if (s.pkMatch && s.pkPhase !== 'playing') return;
    if (s.typed.length === 0) return;
    lastPopupIdRef.current = 0;
    const nextTyped = s.typed.slice(0, -1);
    s.typed = nextTyped;
    setTyped(nextTyped);
    setFeedback('已删去上一键，重新盲按');
    setFeedbackKind('idle');
    triggerSoundAndVib('bs');
    showKeyFlash('backspace', 'bs', undefined, 160);
  }, [showKeyFlash, triggerSoundAndVib]);

  const pressKey = useCallback((keyId: string) => {
    const s = stateRef.current;
    if (s.complete) return;
    if (s.pkMatch && s.pkPhase !== 'playing') return;
    // The completed word can linger briefly, but the next key belongs to the next word.
    if (wordTimerRef.current) {
      clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
      s.wordIdx += 1;
      s.typed = [];
      setWordIdx(s.wordIdx);
    }

    const word = s.deck[s.wordIdx % s.deck.length] || s.deck[0];
    if (!word) return;
    const targetSeq = getTargetSequence(word, s.mode);
    const pos = s.typed.length;
    if (pos >= targetSeq.length) return;

    let curStart = s.startMs;
    if (curStart === 0) {
      curStart = Date.now();
      s.startMs = curStart;
      setStartMs(curStart);
    }

    const expected = targetSeq[pos];
    const hit = classifyKeyHit(s.mode, keyId, expected);
    const nextTotal = s.totalKeys + 1;
    const nextPerfect = s.perfectKeys + (hit.kind === 'perfect' ? 1 : 0);
    const nextTyped = [...s.typed, { pressed: keyId, target: expected, kind: hit.kind, dist: hit.dist }];

    /* GitHub-style combo points: perfect = 100 + up to +100 combo bonus, near = 40, miss = 0. */
    let gained = 0;
    if (hit.kind === 'perfect') {
      comboRef.current += 1;
      gained = 100 + Math.min(comboRef.current - 1, 10) * 10;
    } else if (hit.kind === 'near') {
      comboRef.current = 0;
      gained = 40;
    } else {
      comboRef.current = 0;
    }
    if (gained > 0) {
      popupSeqRef.current += 1;
      const pid = popupSeqRef.current;
      lastPopupIdRef.current = pid;
      const popup: ScorePopup = {
        id: pid,
        kid: keyId,
        text: `+${gained}`,
        color: hit.kind === 'perfect' ? (p.isDark ? '#4ade80' : '#15803d') : '#C78322'
      };
      setPopups((prev) => [...prev.slice(-5), popup]);
      setTimeout(() => {
        setPopups((prev) => {
          /* 飘字已被清理时返回原引用，避免无意义的全组件重渲染加剧高速打字时的 JS 线程饱和 */
          if (!prev.some((item) => item.id === pid)) return prev;
          return prev.filter((item) => item.id !== pid);
        });
      }, 760);
    } else {
      lastPopupIdRef.current = 0;
    }

    s.totalKeys = nextTotal;
    s.perfectKeys = nextPerfect;
    s.typed = nextTyped;

    setTotalKeys(nextTotal);
    setPerfectKeys(nextPerfect);
    setTyped(nextTyped);

    triggerSoundAndVib(hit.kind);
    showKeyFlash(keyId, hit.kind, hit.kind === 'perfect' ? undefined : expected, hit.kind === 'perfect' ? 220 : 420);

    if (hit.kind === 'perfect') {
      setFeedback(comboRef.current >= 3 ? `命中 · ${comboRef.current} 连击！+${gained}` : `精准命中 +${gained}`);
      setFeedbackKind('perfect');
    } else if (hit.kind === 'near') {
      setFeedback(`偏一键 · 正确键已标出 +${gained}`);
      setFeedbackKind('near');
    } else {
      setFeedback('偏远 · 点退格可重敲');
      setFeedbackKind('miss');
    }

    const liveSec = Math.max(0.2, (Date.now() - curStart) / 1000);
    const liveAcc = Math.round((nextPerfect / nextTotal) * 100);
    const liveKps = Number((nextTotal / liveSec).toFixed(2));
    const liveScore = computeCompositeScore(liveAcc, liveKps);

    if (nextTyped.length >= targetSeq.length) {
      const nextDone = s.wordsDone + 1;
      s.wordsDone = nextDone;
      setWordsDone(nextDone);
      onSfx('wordClear');

      if (nextDone >= ROUND_SIZE) {
        const finalSec = Number(liveSec.toFixed(1));
        const finalGrade = computeGrade(liveAcc, liveKps).grade;
        s.complete = true;
        setComplete(true);
        setEndStats({ sec: finalSec, acc: liveAcc, kps: liveKps, score: liveScore, grade: finalGrade });
        setFeedback('本轮 15 词全部完成！');
        setFeedbackKind('perfect');
        onSfx('roundClear');
        if (s.pkMatch && pk && pk.state.active) {
          pk.finishMyRound({
            wordsDone: ROUND_SIZE,
            accuracy: liveAcc,
            durationSec: finalSec,
            kps: liveKps,
            pkScore: liveScore,
            mode: s.mode,
            finished: true
          });
        }
        onFinish({
          mode: s.mode,
          accuracy: liveAcc,
          durationSec: finalSec,
          kps: liveKps,
          score: liveScore,
          grade: finalGrade,
          packLabel: s.pkMatch ? '双人实时PK' : (WORD_PACKS[s.packIdx]?.label || '随机混抽')
        });
        return;
      }

      if (s.pkMatch && pk && pk.state.active && s.pkPhase === 'playing') {
        pk.updateMyProgress({
          wordsDone: nextDone,
          accuracy: liveAcc,
          durationSec: liveSec,
          kps: liveKps,
          pkScore: liveScore,
          mode: s.mode,
          finished: false
        });
      }

      wordTimerRef.current = setTimeout(() => {
        wordTimerRef.current = null;
        if (stateRef.current.complete) return;
        const nextIdx = stateRef.current.wordIdx + 1;
        stateRef.current.wordIdx = nextIdx;
        stateRef.current.typed = [];
        setWordIdx(nextIdx);
        setTyped([]);
        setFlashMap({});
        setFeedbackKind('idle');
        setFeedback(`第 ${nextDone + 1} / ${ROUND_SIZE} 词 · 保持节奏`);
      }, 210);
    } else if (s.pkMatch && pk && pk.state.active && s.pkPhase === 'playing' && nextTotal % 3 === 0) {
      pk.updateMyProgress({
        wordsDone: s.wordsDone,
        accuracy: liveAcc,
        durationSec: liveSec,
        kps: liveKps,
        pkScore: liveScore,
        mode: s.mode,
        finished: false
      });
    }
  }, [onFinish, onSfx, pk, showKeyFlash, triggerSoundAndVib, p.isDark]);

  const skipWord = useCallback(() => {
    const s = stateRef.current;
    if (s.pkMatch || s.complete) return;
    if (wordTimerRef.current) {
      clearTimeout(wordTimerRef.current);
      wordTimerRef.current = null;
    }
    const nextIdx = s.wordIdx + 1;
    s.wordIdx = nextIdx;
    s.typed = [];
    setWordIdx(nextIdx);
    setTyped([]);
    setFlashMap({});
    comboRef.current = 0;
    setFeedbackKind('idle');
    setFeedback('已换一个新词');
  }, []);

  const handleModeSwap = useCallback(() => {
    if (stateRef.current.pkMatch) return;
    const next: KeyboardMode = stateRef.current.mode === '26' ? '9' : '26';
    onModeChange(next);
    resetRound();
  }, [onModeChange, resetRound]);

  const handlePackSelect = useCallback((idx: number) => {
    if (stateRef.current.pkMatch) return;
    onPackChange(idx);
    resetRound(idx);
  }, [onPackChange, resetRound]);

  const handleCycleVib = useCallback(() => {
    const cur = stateRef.current.vibrationLevel;
    const idx = VIB_STEPS.findIndex((v) => v >= cur);
    const next = VIB_STEPS[(idx + 1) % VIB_STEPS.length];
    onVibrationChange(next);
    if (next > 0) onVibrate(next);
  }, [onVibrate, onVibrationChange]);

  /* Desktop physical keyboard bridge (strictly desktop wideView only; never mounted on mobile phones) */
  const [kbVal, setKbVal] = useState(SENTINEL_A);
  const prevRawRef = useRef(SENTINEL_A);
  const sentinelToggleRef = useRef(false);
  const [kbFocused, setKbFocused] = useState(false);
  const [kbFocusReq, setKbFocusReq] = useState(false);
  const [imeWarn, setImeWarn] = useState(false);
  const kbTrimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const requestDesktopFocus = useCallback(() => {
    if (!desktopMode) return;
    setKbFocusReq(false);
    setTimeout(() => setKbFocusReq(true), 24);
  }, [desktopMode]);

  useEffect(() => {
    if (!desktopMode) return undefined;
    const t = setTimeout(() => setKbFocusReq(true), 320);
    return () => {
      clearTimeout(t);
      if (kbTrimTimerRef.current) {
        clearTimeout(kbTrimTimerRef.current);
        kbTrimTimerRef.current = null;
      }
    };
  }, [desktopMode]);

  const resetDesktopBuffer = useCallback(() => {
    sentinelToggleRef.current = !sentinelToggleRef.current;
    const next = sentinelToggleRef.current ? SENTINEL_B : SENTINEL_A;
    prevRawRef.current = next;
    setKbVal(next);
    return next;
  }, []);

  const handleDesktopInput = useCallback((e: any) => {
    const raw = String(e?.detail?.value ?? '');
    const prev = prevRawRef.current;
    if (kbTrimTimerRef.current) {
      clearTimeout(kbTrimTimerRef.current);
      kbTrimTimerRef.current = null;
    }
    if (raw.length === 0) {
      setImeWarn(false);
      pressBackspace();
      return resetDesktopBuffer();
    }
    let lcp = 0;
    const minLen = Math.min(prev.length, raw.length);
    while (lcp < minLen && prev[lcp] === raw[lcp]) lcp += 1;
    const deletedCount = prev.length - lcp;
    const added = raw.slice(lcp);

    prevRawRef.current = raw;
    setKbVal(raw);

    if (added.length > 0) {
      let sawNonAscii = false;
      const curMode = stateRef.current.mode;
      for (let i = 0; i < added.length; i += 1) {
        const ch = added[i];
        if (curMode === '26' && /^[a-zA-Z]$/.test(ch)) {
          pressKey(ch.toLowerCase());
        } else if (curMode === '9' && /^[1-9]$/.test(ch)) {
          pressKey(ch);
        } else if (ch.charCodeAt(0) > 127) {
          sawNonAscii = true;
        }
      }
      setImeWarn(sawNonAscii);
    } else if (deletedCount > 0) {
      setImeWarn(false);
      for (let i = 0; i < Math.min(deletedCount, 3); i += 1) {
        pressBackspace();
      }
    }

    if (raw.length >= 48) {
      kbTrimTimerRef.current = setTimeout(() => {
        kbTrimTimerRef.current = null;
        resetDesktopBuffer();
      }, 280);
    }
    return undefined;
  }, [pressBackspace, pressKey, resetDesktopBuffer]);

  const handleDesktopConfirm = useCallback(() => {
    if (stateRef.current.complete && !stateRef.current.pkMatch) {
      resetRound();
    }
  }, [resetRound]);

  // Budget from the space below Douyin's navigation bar, including two rows of input slots.
  const availableHeight = height - topInset - 4;
  const tiny = availableHeight < 545;
  const short = compact || availableHeight < 670;
  const gap = tiny ? 3 : short ? 6 : 8;
  const actionHeight = tiny ? 32 : short ? 36 : 44;
  const themeHeight = tiny ? 28 : short ? 32 : 38;
  const panelPad = tiny ? 5 : short ? 8 : 12;
  const showLegend = !short || pkMatch;
  const padX = 3;
  const cardInnerPad = 3;
  const kbOuterW = width - padX * 2 - cardInnerPad * 2;
  // Trim outer panel/tray padding so the keyboard uses nearly the full width
  // while every key still shares the exact original 26-key (11.53u) / 9-key
  // (4.74u) ratio. Account for the two 1px borders so flex never narrows keys.
  const trayMargin = 8 - cardInnerPad - 1;
  const kbPadX = 2;
  const kbContentW = kbOuterW - 2 * (1 + trayMargin + 1 + kbPadX);
  const topControlsH = pkMatch ? 106 : 32 + 2 * (short ? 26 : 28) + (short ? 44 : 52) + 4 * gap;
  const bottomSpace = tiny ? 8 : short ? 10 : 16;
  const promptH = tiny ? 101 : short ? 124 : 154;
  const panelChromeH = 2 * panelPad + 2 + (tiny ? 27 : 30);
  const trayChromeH = short ? (showLegend ? 44 : 16) : 58;
  const controlsH = actionHeight + themeHeight + 2 * gap;
  const gridMaxH = Math.max(1, availableHeight - topControlsH - bottomSpace - panelChromeH - promptH - trayChromeH - controlsH);

  const kb26 = useMemo(() => {
    // Fit the complete three-row grid using a single unit on both axes.
    const unitsW = 10 + 9 * 0.17;
    const u = Math.min(kbContentW / unitsW, gridMaxH / (3 * 1.28 + 2 * 0.28));
    const qGapX = 0.17 * u;
    const sideGap = 0.29 * u;
    const sideW = 1.5 * (u + qGapX) - sideGap;
    return { qW: u, qGapX, qH: 1.28 * u, qGapY: 0.28 * u, sideW, sideGap, scale: u * unitsW / 319 };
  }, [kbContentW, gridMaxH]);

  const kb9 = useMemo(() => {
    const unitsH = 3 * 0.58 + 2 * 0.11;
    const u = Math.min(kbContentW / 4.74, gridMaxH / unitsH);
    return {
      kW: u, kH: 0.58 * u, gapX: 0.10 * u, gapY: 0.11 * u,
      railW: 0.62 * u, bsW: 0.72 * u, gridH: unitsH * u, scale: u * 4.74 / 319
    };
  }, [kbContentW, gridMaxH]);
  const keyScale = mode === '26' ? kb26.scale : kb9.scale;

  /* Popup anchor for the GitHub-style "+points" floating above the pressed key. */
  const popupPos = (kid: string): { x: number; y: number } | null => {
    const padLeft = 1 + kbPadX;
    const padTop = short ? 6 : 13;
    if (mode === '26') {
      const rowIdx = QWERTY_ROWS.findIndex((r) => r.indexOf(kid) >= 0);
      if (rowIdx < 0) return null;
      const colIdx = QWERTY_ROWS[rowIdx].indexOf(kid);
      const u = kb26.qW;
      const gx = kb26.qGapX;
      const gy = kb26.qGapY;
      let totalW = 0;
      let rowStart = 0;
      if (rowIdx === 0) {
        totalW = 10 * u + 9 * gx;
        rowStart = 0;
      } else if (rowIdx === 1) {
        totalW = 9 * u + 8 * gx;
        rowStart = 0;
      } else {
        totalW = kb26.sideW * 2 + kb26.sideGap * 2 + 7 * u + 6 * gx;
        rowStart = kb26.sideW + kb26.sideGap;
      }
      const centerStart = (kbContentW - totalW) / 2;
      return {
        x: padLeft + centerStart + rowStart + colIdx * (u + gx) + u / 2,
        y: padTop + rowIdx * (kb26.qH + gy) - 16
      };
    }
    const rowIdx = T9_ROWS.findIndex((r) => r.indexOf(kid) >= 0);
    if (rowIdx < 0) return null;
    const colIdx = T9_ROWS[rowIdx].indexOf(kid);
    const totalW = kb9.railW + kb9.gapX + (3 * kb9.kW + 2 * kb9.gapX) + kb9.gapX + kb9.bsW;
    const gridStart = (kbContentW - totalW) / 2 + kb9.railW + kb9.gapX;
    return {
      x: padLeft + gridStart + colIdx * (kb9.kW + kb9.gapX) + kb9.kW / 2,
      y: padTop + rowIdx * (kb9.kH + kb9.gapY) - 12
    };
  };

  /* Touch-instant + desktop-click-safe key handler.
     触摸按下立即结算（零延迟），同时记录快照供"滑动换键"纠错。 */
  const onKeyTouchStart = useCallback((kid: string) => {
    lastTouchAtRef.current = Date.now();
    const s = stateRef.current;
    const typedLen = s.typed.length;
    const snapshot = { combo: comboRef.current, total: s.totalKeys, perfect: s.perfectKeys };
    if (kid === 'backspace') {
      pressBackspace();
      activeTouchRef.current = {
        id: -1, kid, typedLen, startAt: Date.now(), kind: 'bs', snapshot, popupId: 0
      };
      return;
    }
    pressKey(kid);
    const entry = stateRef.current.typed[typedLen];
    if (!entry) {
      /* 按键被守卫拦截（完赛/PK 未开打等），无可纠错对象 */
      activeTouchRef.current = null;
      return;
    }
    activeTouchRef.current = {
      id: -1, kid, typedLen: typedLen + 1, startAt: Date.now(), kind: entry.kind, snapshot, popupId: lastPopupIdRef.current
    };
  }, [pressBackspace, pressKey]);

  const onKeyClick = useCallback((kid: string) => {
    /* 200ms 守卫：touchstart 已处理的点击仍被拦（不双触发）；
       但高速打字中 touchstart 被桥丢弃时，对应 click 在 200ms 之外到达，可放行救回丢键。 */
    if (Date.now() - lastTouchAtRef.current < 200) return;
    if (kid === 'backspace') pressBackspace();
    else pressKey(kid);
  }, [pressBackspace, pressKey]);

  /* 缓存托盘矩形，供坐标→键位映射（缝隙吸附 / 滑动换键）使用。 */
  useEffect(() => {
    const query = Taro.createSelectorQuery();
    query.select('#kb-tray-native').boundingClientRect((rect: any) => {
      if (rect && rect.width > 0) kbTrayRectRef.current = rect;
    }).exec();
  }, [kbContentW, kb26, kb9, mode, short, tiny, pkMatch]);

  /* 触摸坐标 → 键位：按布局公式纯数学映射，容许落在键缝/键缘的触摸吸附到最近键。 */
  const mapTrayPoint = (clientX: number, clientY: number): string | null => {
    const rect = kbTrayRectRef.current;
    if (!rect || rect.width <= 0) return null;
    const padTop = short ? 6 : 13;
    const trayOuterW = kbContentW + 2 * (kbPadX + 1);
    const scale = rect.width / trayOuterW;
    if (!isFinite(scale) || scale <= 0) return null;
    const lx = (clientX - rect.left) / scale - (kbPadX + 1);
    const ly = (clientY - rect.top) / scale - padTop;
    if (mode === '26') {
      const u = kb26.qW, gx = kb26.qGapX, gy = kb26.qGapY, qH = kb26.qH;
      const rowH = qH + gy;
      const rowIdx = Math.round((ly - qH / 2) / rowH);
      if (rowIdx < 0 || rowIdx > 2) return null;
      const rowTop = rowIdx * rowH;
      if (Math.abs(ly - (rowTop + qH / 2)) > qH / 2 + gy * 0.8) return null;
      let start = 0; let count = 0; let keyList: string[] = []; let leadW = 0; let leadGap = 0; let tailBs = false;
      if (rowIdx === 0) {
        start = (kbContentW - (10 * u + 9 * gx)) / 2; count = 10; keyList = QWERTY_ROWS[0];
      } else if (rowIdx === 1) {
        start = (kbContentW - (9 * u + 8 * gx)) / 2; count = 9; keyList = QWERTY_ROWS[1];
      } else {
        const totalW = kb26.sideW * 2 + kb26.sideGap * 2 + 7 * u + 6 * gx;
        start = (kbContentW - totalW) / 2;
        leadW = kb26.sideW; leadGap = kb26.sideGap; count = 7; keyList = QWERTY_ROWS[2]; tailBs = true;
      }
      const cell = u + gx;
      const keysStart = start + leadW + leadGap;
      const colIdx = Math.round((lx - keysStart) / cell);
      if (tailBs) {
        const bsStart = keysStart + count * cell;
        const bsCenter = bsStart + kb26.sideW / 2;
        if (Math.abs(lx - bsCenter) <= kb26.sideW / 2 + gx * 0.8 && lx >= bsStart - gx * 0.6) return 'backspace';
      }
      if (colIdx < 0 || colIdx >= count) return null;
      const center = keysStart + colIdx * cell + u / 2;
      if (Math.abs(lx - center) > u / 2 + gx * 0.55) return null;
      return keyList[colIdx];
    }
    const u = kb9.kW, gx = kb9.gapX, gy = kb9.gapY, kH = kb9.kH;
    const totalW = kb9.railW + gx + 3 * u + 2 * gx + gx + kb9.bsW;
    const gridStart = (kbContentW - totalW) / 2;
    const rowIdx = Math.round((ly - kH / 2) / (kH + gy));
    if (rowIdx < 0 || rowIdx > 2) return null;
    const rowTop = rowIdx * (kH + gy);
    if (Math.abs(ly - (rowTop + kH / 2)) > kH / 2 + gy * 0.8) return null;
    const keysStart = gridStart + kb9.railW + gx;
    const cell = u + gx;
    const colIdx = Math.round((lx - keysStart) / cell);
    if (colIdx >= 0 && colIdx < 3) {
      const center = keysStart + colIdx * cell + u / 2;
      if (Math.abs(lx - center) <= u / 2 + gx * 0.55) return T9_ROWS[rowIdx][colIdx];
      return null;
    }
    const bsStart = keysStart + 3 * u + 2 * gx + gx;
    const bsCenter = bsStart + kb9.bsW / 2;
    if (Math.abs(lx - bsCenter) <= kb9.bsW / 2 + gx * 0.8) return 'backspace';
    return null;
  };

  /* 托盘级触摸：键帽冒泡上来的记录触摸 id；按在键缝上的坐标吸附到最近键。 */
  const onTrayTouchStart = (e: any) => {
    if (kbTrayRectRef.current === null) {
      const query = Taro.createSelectorQuery();
      query.select('#kb-tray-native').boundingClientRect((rect: any) => {
        if (rect && rect.width > 0) kbTrayRectRef.current = rect;
      }).exec();
    }
    const t = e?.touches?.[0];
    const kid = e?.target?.dataset?.kid;
    if (kid) {
      /* 键帽自身 handler 已结算，这里补记触摸 id 供滑动纠错 */
      if (activeTouchRef.current && t) activeTouchRef.current.id = t.identifier;
      return;
    }
    if (!t) return;
    const mapped = mapTrayPoint(t.clientX, t.clientY);
    if (!mapped) return;
    onKeyTouchStart(mapped);
    if (activeTouchRef.current) activeTouchRef.current.id = t.identifier;
  };

  /* 滑动换键纠错：按下后 150ms 内手指滑到相邻键 → 撤销刚才那键、改判新键。
     命中(perfect)不可撤销；另一根手指已输入时不干预，双指打字安全。 */
  const onTrayTouchMove = (e: any) => {
    const at = activeTouchRef.current;
    if (!at || at.kind === 'perfect' || at.kind === 'bs') return;
    if (Date.now() - at.startAt > 150 || wordTimerRef.current) return;
    const touches = e?.changedTouches || e?.touches || [];
    let t: any = null;
    for (let i = 0; i < touches.length; i += 1) {
      if (at.id >= 0 ? touches[i].identifier === at.id : touches.length === 1) { t = touches[i]; break; }
    }
    if (!t) return;
    const mapped = mapTrayPoint(t.clientX, t.clientY);
    if (!mapped || mapped === at.kid) return;
    const s = stateRef.current;
    if (s.typed.length !== at.typedLen) return;
    /* 撤销上一次按键，恢复快照 */
    s.typed = s.typed.slice(0, -1);
    s.totalKeys = at.snapshot.total;
    s.perfectKeys = at.snapshot.perfect;
    comboRef.current = at.snapshot.combo;
    setTyped(s.typed);
    setTotalKeys(s.totalKeys);
    setPerfectKeys(s.perfectKeys);
    if (at.popupId) setPopups((prev) => prev.filter((item) => item.id !== at.popupId));
    lastPopupIdRef.current = 0;
    if (mapped === 'backspace') {
      /* 撤销误触键已等效删除，不再额外退格 */
      showKeyFlash('backspace', 'bs', undefined, 160);
      setFeedback('已撤销误触键，重新盲按');
      setFeedbackKind('idle');
      activeTouchRef.current = null;
      return;
    }
    pressKey(mapped);
    const entry = s.typed[s.typed.length - 1];
    activeTouchRef.current = {
      ...at,
      kid: mapped,
      typedLen: s.typed.length,
      kind: entry ? entry.kind : 'miss',
      popupId: lastPopupIdRef.current
    };
  };

  const onTrayTouchEnd = () => {
    activeTouchRef.current = null;
  };

  const nowTs = Date.now();
  const stateFor = (kid: string): KeyVisualState => {
    let target = false;
    const keys = Object.keys(flashMap);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      const f = flashMap[k];
      if (f.until < nowTs) continue;
      if (k === kid) {
        if (f.kind === 'perfect') return 'hit';
        if (f.kind === 'near') return 'near';
        if (f.kind === 'miss') return 'miss';
      } else if (f.targetId === kid) {
        target = true;
      }
    }
    return target ? 'target' : 'idle';
  };
  const bsEntry = flashMap.backspace;
  const bsActive = !!bsEntry && bsEntry.until >= nowTs;

  const word = deck[wordIdx % deck.length] || deck[0];
  const targetSeq = word ? getTargetSequence(word, mode) : '';
  const letters = targetSeq.split('');
  const perRow = letters.length > 10 ? Math.ceil(letters.length / 2) : letters.length;
  const slotRows = letters.length > perRow ? [letters.slice(0, perRow), letters.slice(perRow)] : [letters];
  const slotH = tiny ? 18 : short ? 23 : 28;
  const slotW = Math.min(slotH, 25, Math.floor((kbOuterW - 2) / Math.max(1, perRow)) - 4);

  const acc = complete ? endStats.acc : totalKeys > 0 ? Math.round((perfectKeys / totalKeys) * 100) : 100;
  const accColor = acc >= 85 ? (p.isDark ? '#4ade80' : '#15803d') : acc >= 65 ? p.accentDeep : '#e11d48';
  const hintColor = feedbackKind === 'perfect'
    ? (p.isDark ? '#86efac' : '#15803d')
    : feedbackKind === 'near'
      ? p.accentDeep
      : feedbackKind === 'miss'
        ? (p.isDark ? '#fca5a5' : '#dc2626')
        : p.sub;

  const wordFontSize = Math.min(tiny ? 25 : short ? 31 : 36, Math.floor((kbOuterW - 8) / Math.max(1, word?.text.length || 1)));

  /* Desktop keyboard dock placement */
  const dockW = 216;
  const rightEdge = offsetLeft + width;
  const dockOnRight = viewportWidth - rightEdge >= dockW + 24;
  const dockLeft = dockOnRight ? rightEdge + 18 : 12;
  const dockTop = dockOnRight ? 120 : Math.max(80, height - 156);

  const meStats = pkState?.me;
  const oppStats = pkState?.opp;
  const canRematch = pkPhase === 'finished' && meStats?.finished && oppStats?.finished;

  return (
    <View style={{ position: 'fixed', left: '0px', top: '0px', width: '100%', height: '100%', zIndex: 20, pointerEvents: 'none' }}>
      <View
        style={{
          position: 'fixed',
          left: `${offsetLeft}px`,
          top: '0px',
          width: `${width}px`,
          height: `${height}px`,
          paddingTop: `${topInset + 4}px`,
          paddingBottom: `${bottomSpace}px`,
          paddingLeft: `${padX}px`,
          paddingRight: `${padX}px`,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 20,
          pointerEvents: 'auto'
        }}
      >
        {/* Top bar */}
        <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: `${gap}px` }}>
          {pkMatch ? (
            <>
              <View
                onClick={onExitPk}
                style={{
                  paddingLeft: '11px',
                  paddingRight: '11px',
                  height: '30px',
                  borderRadius: '15px',
                  backgroundColor: p.panel,
                  border: `1px solid ${p.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: '12px', fontWeight: '700', color: p.text }}>退出 PK</Text>
              </View>
              <View
                style={{
                  paddingLeft: '12px',
                  paddingRight: '12px',
                  height: '30px',
                  borderRadius: '15px',
                  backgroundColor: p.panel,
                  border: `1px solid ${p.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: '14px', fontWeight: '900', color: p.text }}>{`PK 房 ${pkState?.roomCode || ''}`}</Text>
              </View>
              <View
                style={{
                  paddingLeft: '10px',
                  paddingRight: '10px',
                  height: '28px',
                  borderRadius: '14px',
                  backgroundColor: '#B87328',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: '11px', fontWeight: '800', color: '#FFFBEB' }}>{`${mode} 键对战`}</Text>
              </View>
            </>
          ) : (
            <>
              <View
                style={{
                  paddingLeft: '12px',
                  paddingRight: '12px',
                  height: '32px',
                  borderRadius: '16px',
                  backgroundColor: p.panel,
                  border: `1px solid ${p.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: '15px', fontWeight: '900', color: p.text }}>无字盲打</Text>
              </View>
              <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                <View
                  onClick={onOpenBoard}
                  style={{
                    paddingLeft: '11px',
                    paddingRight: '11px',
                    height: '32px',
                    borderRadius: '16px',
                    backgroundColor: p.isDark ? 'rgba(255,255,255,0.16)' : '#1e293b',
                    marginRight: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Text style={{ fontSize: '12px', fontWeight: '700', color: '#FEF3C7' }}>排行榜</Text>
                </View>
                <View
                  onClick={handleModeSwap}
                  style={{
                    paddingLeft: '11px',
                    paddingRight: '11px',
                    height: '32px',
                    borderRadius: '16px',
                    backgroundColor: p.isDark ? 'rgba(255,255,255,0.16)' : '#1e293b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Text style={{ fontSize: '12px', fontWeight: '700', color: '#FEF3C7' }}>
                    {mode === '26' ? '26键⇄9键' : '9键⇄26键'}
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>

        {!pkMatch ? (
          <>
            {/* Word packs row */}
            <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', marginBottom: `${gap}px` }}>
              {WORD_PACKS.map((pack, i) => {
                const sel = packIdx === i;
                return (
                  <View
                    key={pack.label}
                    onClick={() => handlePackSelect(i)}
                    style={{
                      flex: '1 1 0',
                      height: `${short ? 26 : 28}px`,
                      marginRight: i < WORD_PACKS.length - 1 ? '4px' : '0px',
                      borderRadius: '14px',
                      backgroundColor: sel ? (p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b') : p.panel,
                      border: sel ? 'none' : `1px solid ${p.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Text style={{ fontSize: '11px', fontWeight: sel ? '800' : '600', color: sel ? '#FEF3C7' : p.sub }}>
                      {pack.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Switch sounds + Vibration pill row */}
            <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', marginBottom: `${gap}px` }}>
              {SOUNDS.map((sd) => {
                const sel = soundId === sd.id;
                return (
                  <View
                    key={sd.id}
                    onClick={() => { onSoundChange(sd.id); onSfx(sd.id); }}
                    style={{
                      flex: '1 1 0',
                      height: `${short ? 26 : 28}px`,
                      marginRight: '5px',
                      borderRadius: '14px',
                      backgroundColor: sel ? (p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b') : p.panel,
                      border: sel ? 'none' : `1px solid ${p.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Text style={{ fontSize: '11px', fontWeight: sel ? '700' : '600', color: sel ? '#FFFBEB' : p.sub }}>
                      {`♪ ${sd.label.slice(0, 2)}`}
                    </Text>
                  </View>
                );
              })}
              <View
                onClick={handleCycleVib}
                style={{
                  width: '76px',
                  height: `${short ? 26 : 28}px`,
                  borderRadius: '14px',
                  backgroundColor: vibrationLevel > 0 ? (p.isDark ? 'rgba(199,131,34,0.34)' : 'rgba(253,242,217,0.96)') : p.panel,
                  border: vibrationLevel > 0 ? '1px solid #C78322' : `1px solid ${p.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Text style={{ fontSize: '11px', fontWeight: '800', color: vibrationLevel > 0 ? p.accentDeep : p.sub }}>
                  {vibShortLabel(vibrationLevel)}
                </Text>
              </View>
            </View>

            <View
              onClick={onOpenPk}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
                padding: '0 12px',
                height: `${short ? 44 : 52}px`,
                borderRadius: '15px',
                marginBottom: `${gap}px`,
                backgroundColor: '#FFC457',
                backgroundImage: 'linear-gradient(105deg, #FFDB81, #FFB63F)',
                borderBottom: '3px solid #CA8121',
                boxSizing: 'border-box',
                whiteSpace: 'nowrap'
              }}
            >
              <View style={{ display: 'flex', flexDirection: 'column' }}>
                <Text style={{ fontSize: '17px', lineHeight: '21px', fontWeight: '900', color: '#241A0C' }}>双人实时 PK</Text>
                <Text style={{ fontSize: '11px', lineHeight: '14px', fontWeight: '600', color: '#60400F' }}>同打 15 词 · 比准度和手速</Text>
              </View>
              <View style={{ padding: '0 14px', height: `${short ? 30 : 34}px`, borderRadius: '18px', backgroundColor: '#1E293B', display: 'flex', alignItems: 'center' }}>
                <Text style={{ fontSize: '13px', fontWeight: '800', color: '#FFFAE9' }}>立即开战 →</Text>
              </View>
            </View>
          </>
        ) : (
          /* PK Live VS Progress Bar */
          <View
            style={{
              padding: '8px 10px',
              borderRadius: '14px',
              marginBottom: '8px',
              backgroundColor: p.panel,
              border: themeId === 'ivory' ? '1.5px solid #C78322' : `1px solid ${p.border}`
            }}
          >
            <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <Text style={{ fontSize: '12px', fontWeight: '800', color: p.accentDeep }}>
                {`我方 ${meStats?.wordsDone ?? wordsDone}/${ROUND_SIZE} · ${meStats?.accuracy ?? acc}%`}
              </Text>
              <Text style={{ fontSize: '12px', fontWeight: '900', color: p.accent }}>VS</Text>
              <Text style={{ fontSize: '12px', fontWeight: '800', color: p.blue }}>
                {`对手 ${oppStats?.wordsDone ?? 0}/${ROUND_SIZE} · ${oppStats?.accuracy ?? 100}%`}
              </Text>
            </View>
            <View style={{ display: 'flex', flexDirection: 'row', marginBottom: '4px' }}>
              {Array.from({ length: ROUND_SIZE }).map((_, i) => (
                <View
                  key={`m${i}`}
                  style={{
                    flex: '1 1 0',
                    height: '5px',
                    borderRadius: '2.5px',
                    marginRight: i < ROUND_SIZE - 1 ? '2px' : '0px',
                    backgroundColor: i < (meStats?.wordsDone ?? wordsDone) ? (p.isDark ? p.accent : '#B87328') : p.track
                  }}
                />
              ))}
            </View>
            <View style={{ display: 'flex', flexDirection: 'row' }}>
              {Array.from({ length: ROUND_SIZE }).map((_, i) => (
                <View
                  key={`o${i}`}
                  style={{
                    flex: '1 1 0',
                    height: '5px',
                    borderRadius: '2.5px',
                    marginRight: i < ROUND_SIZE - 1 ? '2px' : '0px',
                    backgroundColor: i < (oppStats?.wordsDone ?? 0) ? (p.isDark ? p.blue : '#2563eb') : p.track
                  }}
                />
              ))}
            </View>
          </View>
        )}

        {/* Main Frosted Studio Card anchored cleanly to the bottom safe margin */}
        <View
          style={{
            flex: '1 1 0',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderRadius: '20px',
            padding: `${panelPad}px ${cardInnerPad}px`,
            backgroundColor: p.panel,
            border: `1px solid ${p.border}`,
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
        >
          {/* Status bar + 15-word progress dashes */}
          <View>
            <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: tiny ? '3px' : '6px' }}>
              <LiveTimer startMs={startMs} frozenSec={complete ? endStats.sec : null} paused={paused} color={p.accentDeep} />
              <Text style={{ fontSize: '14px', fontWeight: '800', color: accColor, fontVariantNumeric: 'tabular-nums' }}>
                {`准确率 ${acc}%`}
              </Text>
              <Text style={{ fontSize: '13px', fontWeight: '700', color: p.sub, fontVariantNumeric: 'tabular-nums' }}>
                {`本轮 ${wordsDone} / ${ROUND_SIZE} 词`}
              </Text>
            </View>
            <View style={{ display: 'flex', flexDirection: 'row' }}>
              {Array.from({ length: ROUND_SIZE }).map((_, i) => (
                <View
                  key={i}
                  style={{
                    flex: '1 1 0',
                    height: '4px',
                    borderRadius: '2px',
                    marginRight: i < ROUND_SIZE - 1 ? '3px' : '0px',
                    backgroundColor: i < wordsDone ? (p.isDark ? p.accent : '#15803d') : i === wordsDone && !complete ? '#C78322' : p.track
                  }}
                />
              ))}
            </View>
          </View>

          {complete ? (
            /* Round Complete Result View */
            <View style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', paddingTop: '12px', paddingBottom: '12px' }}>
              {pkMatch && pkState ? (
                <View style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Text
                    style={{
                      fontSize: '22px',
                      fontWeight: '900',
                      color: oppStats?.finished && (meStats?.pkScore || endStats.score) >= (oppStats?.pkScore || 0) ? p.good : p.accentDeep,
                      marginBottom: '14px'
                    }}
                  >
                    {!oppStats?.finished
                      ? '已完成 · 等待对手完赛…'
                      : (meStats?.pkScore || endStats.score) > (oppStats?.pkScore || 0)
                        ? '你赢了！'
                        : (meStats?.pkScore || endStats.score) < (oppStats?.pkScore || 0)
                          ? '惜败对手'
                          : '势均力敌平局'}
                  </Text>
                  <View style={{ width: '100%', display: 'flex', flexDirection: 'row', marginBottom: '18px' }}>
                    <View
                      style={{
                        flex: '1 1 0',
                        padding: '12px',
                        borderRadius: '14px',
                        marginRight: '8px',
                        backgroundColor: p.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.92)',
                        border: themeId === 'ivory' ? '1.5px solid #C78322' : `1px solid ${p.border}`
                      }}
                    >
                      <Text style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: p.accentDeep }}>
                        {`我方 (${mode}键)`}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '24px', fontWeight: '900', color: p.text, marginTop: '4px' }}>
                        {`${meStats?.pkScore || endStats.score}分`}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '10px', fontWeight: '600', color: p.sub, marginTop: '4px' }}>
                        {`${endStats.acc}% · ${endStats.sec.toFixed(1)}s`}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: p.accentDeep, marginTop: '3px' }}>
                        {`手速 ${endStats.kps} 键/秒`}
                      </Text>
                    </View>
                    <View
                      style={{
                        flex: '1 1 0',
                        padding: '12px',
                        borderRadius: '14px',
                        backgroundColor: p.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.92)',
                        border: `1px solid ${p.border}`
                      }}
                    >
                      <Text style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: p.blue }}>
                        {`对手 (${oppStats?.mode || '26'}键)`}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '24px', fontWeight: '900', color: p.text, marginTop: '4px' }}>
                        {oppStats?.finished ? `${oppStats.pkScore}分` : '—'}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '10px', fontWeight: '600', color: p.sub, marginTop: '4px' }}>
                        {oppStats?.finished ? `${oppStats.accuracy}% · ${oppStats.durationSec.toFixed(1)}s` : `进行中 ${oppStats?.wordsDone || 0}/${ROUND_SIZE}`}
                      </Text>
                      <Text style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: p.blue, marginTop: '3px' }}>
                        {oppStats?.finished ? `手速 ${oppStats.kps} 键/秒` : '对手完赛后显示手速'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ width: '100%', display: 'flex', flexDirection: 'row' }}>
                    <View
                      onClick={canRematch ? () => pk?.requestRematch() : undefined}
                      style={{
                        flex: '1 1 0',
                        height: '44px',
                        borderRadius: '14px',
                        marginRight: '8px',
                        backgroundColor: canRematch ? p.btnBg : p.soft,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '14px', fontWeight: '800', color: canRematch ? p.btnText : p.sub }}>{canRematch ? '再来一局' : '等待对手'}</Text>
                    </View>
                    <View
                      onClick={onExitPk}
                      style={{
                        flex: '1 1 0',
                        height: '44px',
                        borderRadius: '14px',
                        backgroundColor: p.soft,
                        border: `1px solid ${p.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '14px', fontWeight: '700', color: p.text }}>返回单机</Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <View
                    style={{
                      paddingLeft: '14px',
                      paddingRight: '14px',
                      height: '26px',
                      borderRadius: '13px',
                      backgroundColor: 'rgba(222,156,88,0.22)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '10px'
                    }}
                  >
                    <Text style={{ fontSize: '12px', fontWeight: '800', color: p.accentDeep }}>
                      {`${endStats.grade} 级 · ${computeGrade(endStats.acc, endStats.kps).title}`}
                    </Text>
                  </View>
                  <Text style={{ fontSize: '44px', fontWeight: '900', color: p.text, lineHeight: '50px' }}>
                    {`${endStats.score} 分`}
                  </Text>
                  <Text style={{ fontSize: '12px', fontWeight: '600', color: p.sub, marginTop: '8px', marginBottom: '22px' }}>
                    {`15词总耗时 ${endStats.sec.toFixed(1)}s · 精准率 ${endStats.acc}% · 手速 ${endStats.kps} 键/秒`}
                  </Text>
                  <View style={{ width: '100%', display: 'flex', flexDirection: 'row' }}>
                    <View
                      onClick={() => resetRound()}
                      style={{
                        flex: '1 1 0',
                        height: '46px',
                        borderRadius: '14px',
                        marginRight: '8px',
                        backgroundColor: p.btnBg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '15px', fontWeight: '800', color: p.btnText }}>再来一轮</Text>
                    </View>
                    <View
                      onClick={onOpenPk}
                      style={{
                        flex: '1 1 0',
                        height: '46px',
                        borderRadius: '14px',
                        backgroundColor: '#FFC457',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '15px', fontWeight: '800', color: '#241A0C' }}>去双人 PK</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          ) : (
            <>
              {/* Center Prompt: Big Chinese Word + Engraved Slots + Live Feedback */}
              <View style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingTop: '2px', paddingBottom: '2px' }}>
                <Text style={{ fontSize: `${wordFontSize}px`, fontWeight: '900', color: p.text, lineHeight: `${wordFontSize + 6}px`, textAlign: 'center' }}>
                  {word?.text || ''}
                </Text>
                {!short && !p.isDark ? (
                  <View style={{ width: '72px', height: '2.5px', borderRadius: '1.5px', backgroundColor: 'rgba(199,131,34,0.72)', marginTop: '4px', marginBottom: '10px' }} />
                ) : (
                  <View style={{ height: short ? '4px' : '10px' }} />
                )}

                {slotRows.map((row, rIdx) => {
                  const baseIdx = rIdx === 0 ? 0 : perRow;
                  return (
                    <View key={rIdx} style={{ display: 'flex', flexDirection: 'row', justifyContent: 'center', marginBottom: rIdx < slotRows.length - 1 ? '4px' : '0px' }}>
                      {row.map((_, cIdx) => {
                        const gIdx = baseIdx + cIdx;
                        const item = typed[gIdx];
                        const isCur = gIdx === typed.length;
                        const vState: SlotVisualState = item
                          ? item.kind === 'perfect' ? 'hit' : item.kind === 'near' ? 'near' : 'miss'
                          : isCur ? 'cur' : 'empty';
                        return (
                          <SlotCell
                            key={gIdx}
                            width={slotW}
                            height={slotH}
                            marginRight={cIdx < row.length - 1 ? 4 : 0}
                            state={vState}
                            ch={item ? item.pressed.toUpperCase() : ''}
                            p={p}
                          />
                        );
                      })}
                    </View>
                  );
                })}

                <Text style={{ fontSize: tiny ? '11px' : '12px', lineHeight: '16px', fontWeight: '600', color: hintColor, marginTop: `${gap}px`, textAlign: 'center' }}>
                  {`${mode === '9' ? '九键' : '全拼'} ${typed.length}/${targetSeq.length} · ${feedback}`}
                </Text>
              </View>

              {/* Center each row independently to preserve the half-key stagger. */}
              <View>
                <View
                  id="kb-tray-native"
                  onTouchStart={onTrayTouchStart}
                  onTouchMove={onTrayTouchMove}
                  onTouchEnd={onTrayTouchEnd}
                  onTouchCancel={onTrayTouchEnd}
                  style={{
                    position: 'relative',
                    borderRadius: '16px',
                    marginLeft: `${trayMargin}px`,
                    marginRight: `${trayMargin}px`,
                    paddingTop: short ? '6px' : '13px',
                    paddingBottom: '8px',
                    paddingLeft: `${kbPadX}px`,
                    paddingRight: `${kbPadX}px`,
                    backgroundColor: p.kbTray,
                    border: `1px solid ${p.border}`,
                    marginBottom: `${gap}px`
                  }}
                >
                  {mode === '26' ? (
                    <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      {/* Row 0: 10 keys */}
                      <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'center', marginBottom: `${kb26.qGapY}px` }}>
                        {QWERTY_ROWS[0].map((kid, idx) => (
                          <KeyCap
                            key={kid}
                            kid={kid}
                            width={kb26.qW}
                            height={kb26.qH}
                            marginRight={idx < 9 ? kb26.qGapX : 0}
                            radius={6 * keyScale}
                            state={stateFor(kid)}
                            p={p}
                            align="center"
                            padBottom={0}
                            homeBarW={0}
                            homeBarH={0}
                            onTouchStart={onKeyTouchStart}
                            onClick={onKeyClick}
                          />
                        ))}
                      </View>
                      {/* Row 1: 9 keys with F / J homing bars */}
                      <View style={{ display: 'flex', flexDirection: 'row', justifyContent: 'center', marginBottom: `${kb26.qGapY}px` }}>
                        {QWERTY_ROWS[1].map((kid, idx) => {
                          const isHome = kid === 'f' || kid === 'j';
                          return (
                            <KeyCap
                              key={kid}
                              kid={kid}
                              width={kb26.qW}
                              height={kb26.qH}
                              marginRight={idx < 8 ? kb26.qGapX : 0}
                              radius={6 * keyScale}
                              state={stateFor(kid)}
                              p={p}
                              align={isHome ? 'bottom' : 'center'}
                              padBottom={isHome ? 6.5 * keyScale - 1 : 0}
                              homeBarW={isHome ? 10 * keyScale : 0}
                              homeBarH={2.5 * keyScale}
                              onTouchStart={onKeyTouchStart}
                              onClick={onKeyClick}
                            />
                          );
                        })}
                      </View>
                      {/* Row 2: Shift + 7 keys + Backspace */}
                      <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                        <View
                          style={{
                            width: `${kb26.sideW}px`,
                            height: `${kb26.qH}px`,
                            marginRight: `${kb26.sideGap}px`,
                            flexShrink: 0,
                            borderRadius: `${6 * keyScale}px`,
                            backgroundColor: p.isDark ? 'rgba(30,41,59,0.85)' : 'rgba(214,206,192,0.95)',
                            border: `1px solid ${p.keyBorder}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxSizing: 'border-box'
                          }}
                        >
                          <Text style={{ fontSize: `${13 * keyScale}px`, fontWeight: '700', color: p.sub }}>⇧</Text>
                        </View>
                        {QWERTY_ROWS[2].map((kid, idx) => (
                          <KeyCap
                            key={kid}
                            kid={kid}
                            width={kb26.qW}
                            height={kb26.qH}
                            marginRight={idx < 6 ? kb26.qGapX : 0}
                            radius={6 * keyScale}
                            state={stateFor(kid)}
                            p={p}
                            align="center"
                            padBottom={0}
                            homeBarW={0}
                            homeBarH={0}
                            onTouchStart={onKeyTouchStart}
                            onClick={onKeyClick}
                          />
                        ))}
                        <BackspaceCap
                          width={kb26.sideW}
                          height={kb26.qH}
                          marginLeft={kb26.sideGap}
                          radius={10 * keyScale}
                          active={bsActive}
                          p={p}
                          fontSize={17 * keyScale}
                          onTouchStart={onKeyTouchStart}
                          onClick={onKeyClick}
                        />
                      </View>
                    </View>
                  ) : (
                    /* 9-key exact proportional layout: Left 3-dot rail + 3x3 grid (5 centered homing) + Right Backspace */
                    <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                      <View
                        style={{
                          width: `${kb9.railW}px`,
                          height: `${kb9.gridH}px`,
                          marginRight: `${kb9.gapX}px`,
                          flexShrink: 0,
                          borderRadius: `${12 * keyScale}px`,
                          backgroundColor: p.isDark ? 'rgba(30,41,59,0.85)' : 'rgba(214,206,192,0.95)',
                          border: `1px solid ${p.keyBorder}`,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'space-evenly',
                          boxSizing: 'border-box'
                        }}
                      >
                        {[0, 1, 2].map((d) => (
                          <View key={d} style={{ width: `${4 * keyScale}px`, height: `${4 * keyScale}px`, borderRadius: '50%', backgroundColor: p.sub }} />
                        ))}
                      </View>

                      <View style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
                        {T9_ROWS.map((row, rIdx) => (
                          <View key={rIdx} style={{ display: 'flex', flexDirection: 'row', marginBottom: rIdx < 2 ? `${kb9.gapY}px` : '0px' }}>
                            {row.map((kid, cIdx) => (
                              <KeyCap
                                key={kid}
                                kid={kid}
                                width={kb9.kW}
                                height={kb9.kH}
                                marginRight={cIdx < 2 ? kb9.gapX : 0}
                                radius={12 * keyScale}
                                state={stateFor(kid)}
                                p={p}
                                align="center"
                                padBottom={0}
                                homeBarW={kid === '5' ? kb9.kW * 0.34 : 0}
                                homeBarH={2.5 * keyScale}
                                onTouchStart={onKeyTouchStart}
                                onClick={onKeyClick}
                              />
                            ))}
                          </View>
                        ))}
                      </View>

                      <BackspaceCap
                        width={kb9.bsW}
                        height={kb9.gridH}
                        marginLeft={kb9.gapX}
                        radius={10 * keyScale}
                        active={bsActive}
                        p={p}
                        fontSize={17 * keyScale}
                        onTouchStart={onKeyTouchStart}
                        onClick={onKeyClick}
                      />
                    </View>
                  )}

                  {popups.map((item) => {
                    const pos = popupPos(item.kid);
                    if (!pos) return null;
                    return (
                      <Text
                        key={item.id}
                        className="score-pop"
                        style={{
                          position: 'absolute',
                          left: `${pos.x - 26}px`,
                          top: `${pos.y}px`,
                          width: '52px',
                          textAlign: 'center',
                          fontSize: '16px',
                          fontWeight: '900',
                          color: item.color,
                          zIndex: 10,
                          textShadow: p.isDark ? '0 1px 4px rgba(0,0,0,0.65)' : '0 1px 0 rgba(255,255,255,0.95)'
                        }}
                      >
                        {item.text}
                      </Text>
                    );
                  })}

                  {/* Legend row */}
                  <View style={{ display: showLegend ? 'flex' : 'none', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: '17px', marginTop: short ? '11px' : '18px' }}>
                    <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ width: '6px', height: '6px', borderRadius: '3px', backgroundColor: p.isDark ? '#4ade80' : '#16a34a', marginRight: '4px' }} />
                      <Text style={{ fontSize: '11px', color: p.sub, marginRight: '8px' }}>命中</Text>
                      <View style={{ width: '6px', height: '6px', borderRadius: '3px', backgroundColor: '#C78322', marginRight: '4px' }} />
                      <Text style={{ fontSize: '11px', color: p.sub, marginRight: '8px' }}>偏一键</Text>
                      <View style={{ width: '6px', height: '6px', borderRadius: '3px', backgroundColor: '#e11d48', marginRight: '4px' }} />
                      <Text style={{ fontSize: '11px', color: p.sub }}>偏远</Text>
                    </View>
                    <Text style={{ fontSize: '11px', color: p.sub }}>
                      {mode === '26' ? 'F/J 定位凸起' : '5 键中央定位'}
                    </Text>
                  </View>
                </View>

                {/* Bottom Action Row (balanced 27% | 46% | 27%) */}
                {pkMatch ? (
                  <View style={{ display: 'flex', flexDirection: 'row', marginBottom: `${gap}px` }}>
                    <View style={{ flex: '4 1 0', height: `${actionHeight}px`, borderRadius: '13px', marginRight: '8px', backgroundColor: p.soft, border: `1px solid ${p.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: '13px', fontWeight: '700', color: p.sub }}>PK 同题中</Text>
                    </View>
                    <View style={{ flex: '6 1 0', height: `${actionHeight}px`, borderRadius: '13px', backgroundColor: p.soft, border: `1px solid ${p.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: '13px', fontWeight: '800', color: p.accentDeep }}>{`锁定 ${mode} 键对战`}</Text>
                    </View>
                  </View>
                ) : (
                  <View style={{ display: 'flex', flexDirection: 'row', marginBottom: `${gap}px` }}>
                    <View
                      onClick={skipWord}
                      style={{
                        flex: '27 1 0',
                        height: `${actionHeight}px`,
                        borderRadius: '13px',
                        marginRight: '8px',
                        backgroundColor: p.soft,
                        border: `1px solid ${p.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '14px', fontWeight: '800', color: p.text }}>换个词</Text>
                    </View>
                    <View
                      onClick={handleModeSwap}
                      style={{
                        flex: '46 1 0',
                        height: `${actionHeight}px`,
                        borderRadius: '13px',
                        marginRight: '8px',
                        backgroundColor: p.isDark ? p.btnBg : '#1e293b',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '15px', fontWeight: '800', color: p.isDark ? p.btnText : '#FEF3C7' }}>
                        {mode === '26' ? '切换 9 键 →' : '切换 26 键 →'}
                      </Text>
                    </View>
                    <View
                      onClick={() => resetRound()}
                      style={{
                        flex: '27 1 0',
                        height: `${actionHeight}px`,
                        borderRadius: '13px',
                        backgroundColor: p.soft,
                        border: `1px solid ${p.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Text style={{ fontSize: '14px', fontWeight: '800', color: p.text }}>换新轮</Text>
                    </View>
                  </View>
                )}

                {/* Theme Row */}
                <View style={{ display: 'flex', flexDirection: 'row' }}>
                  {THEMES.map((th, i) => {
                    const sel = themeId === th.id;
                    return (
                      <View
                        key={th.id}
                        onClick={() => onThemeChange(th.id)}
                        style={{
                          flex: '1 1 0',
                          height: `${themeHeight}px`,
                          borderRadius: '19px',
                          marginRight: i < THEMES.length - 1 ? '8px' : '0px',
                          backgroundColor: sel ? (p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b') : p.soft,
                          border: sel ? (p.isDark ? '1px solid rgba(255,255,255,0.35)' : 'none') : `1px solid ${p.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Text style={{ fontSize: '13px', fontWeight: sel ? '800' : '600', color: sel ? '#FEF3C7' : p.sub }}>
                          {th.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </>
          )}
        </View>

        {/* PK Countdown Full Overlay */}
        {pkMatch && pkPhase === 'countdown' && pkState ? (
          <View
            style={{
              position: 'fixed',
              left: `${offsetLeft}px`,
              top: '0px',
              width: `${width}px`,
              height: `${height}px`,
              backgroundColor: 'rgba(10,8,6,0.68)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 40
            }}
          >
            <Text style={{ fontSize: '14px', fontWeight: '700', color: '#FDE68A', marginBottom: '12px' }}>
              {`房间 ${pkState.roomCode} · 双方同步倒计时`}
            </Text>
            <Text style={{ fontSize: '88px', fontWeight: '900', color: '#FFFBEB', lineHeight: '96px' }}>
              {pkState.countdownNum > 0 ? String(pkState.countdownNum) : 'GO'}
            </Text>
            <Text style={{ fontSize: '13px', fontWeight: '600', color: '#FDE68A', marginTop: '14px' }}>
              {`我方 ${mode} 键 · 对手 ${pkState.opp.mode} 键`}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Desktop Physical Keyboard Capture Dock (never rendered on phones) */}
      {desktopMode ? (
        <View
          onClick={requestDesktopFocus}
          style={{
            position: 'fixed',
            left: `${dockLeft}px`,
            top: `${dockTop}px`,
            width: `${dockW}px`,
            padding: '12px',
            borderRadius: '16px',
            backgroundColor: p.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(252,248,240,0.94)',
            border: kbFocused
              ? '1.5px solid #16a34a'
              : (p.isDark ? '1px solid rgba(255,255,255,0.20)' : '1.5px solid rgba(199,131,34,0.65)'),
            boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
            zIndex: 30,
            pointerEvents: 'auto'
          }}
        >
          <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: '8px' }}>
            <View
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '4px',
                marginRight: '7px',
                backgroundColor: kbFocused ? '#16a34a' : '#d97706'
              }}
            />
            <Text style={{ fontSize: '13px', fontWeight: '700', color: p.isDark ? '#f8fafc' : '#1e293b' }}>
              {kbFocused ? '实体键盘盲打已开启' : '点击激活实体键盘'}
            </Text>
          </View>
          <Input
            id="desktopKbInput"
            type="text"
            password
            value={kbVal}
            focus={kbFocusReq}
            holdKeyboard
            confirmHold
            maxlength={120}
            placeholder="点此直接敲电脑键盘…"
            placeholderStyle="color:#94a3b8;font-size:12px;"
            onInput={handleDesktopInput}
            onConfirm={handleDesktopConfirm}
            onFocus={() => setKbFocused(true)}
            onBlur={() => { setKbFocused(false); setKbFocusReq(false); }}
            style={{
              width: '100%',
              height: '36px',
              paddingLeft: '10px',
              paddingRight: '10px',
              borderRadius: '10px',
              fontSize: '13px',
              color: p.isDark ? '#f8fafc' : '#1e293b',
              backgroundColor: p.isDark ? 'rgba(30,41,59,0.92)' : '#ffffff',
              border: kbFocused ? '1.5px solid #16a34a' : '1px solid rgba(148,163,184,0.55)',
              boxSizing: 'border-box'
            }}
          />
          <Text
            style={{
              display: 'block',
              marginTop: '7px',
              fontSize: '11px',
              lineHeight: '16px',
              color: imeWarn ? '#dc2626' : (p.isDark ? '#94a3b8' : '#64748b')
            }}
          >
            {imeWarn
              ? '检测到中文输入法，请按 Shift 切回英文'
              : '26键敲字母 · 9键敲 1-9 · 退格删字（支持鼠标和实体键盘同时用）'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
