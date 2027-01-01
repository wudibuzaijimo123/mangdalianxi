import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Image, Text, View } from '@tarojs/components';
import { useCardTaro } from '@tarojs/taro';
import {
  resolveNavigateMiniProgramEnvType,
  type NavigateMiniProgramEnvType
} from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard';
import manifest from '@/assets/manifest.json';
import { useImmersiveSafeArea } from '@/hooks/useImmersiveSafeArea';
import { QWERTY_ROWS, T9_ROWS, classifyKeyHit, getTargetSequence, type KeyboardMode, type HitKind } from '@/data/blind-engine';
import './index.css';

interface CardWord {
  text: string;
  pinyin: string;
}

const CARD_WORDS: CardWord[] = [
  { text: '想你', pinyin: 'xiangni' },
  { text: '键盘侠', pinyin: 'jianpanxia' },
  { text: '海阔天空', pinyin: 'haikuotiankong' },
  { text: '未来可期', pinyin: 'weilaikeqi' },
  { text: '手速王者', pinyin: 'shousuwangzhe' },
  { text: '周末愉快', pinyin: 'zhoumoyukuai' },
  { text: '别让我等', pinyin: 'bierangwodeng' },
  { text: '平安喜乐', pinyin: 'pinganxile' },
  { text: '心想事成', pinyin: 'xinxiangshicheng' },
  { text: '全键盲打', pinyin: 'quanjianmangda' }
];



const THEMES: Array<{ id: 'ivory' | 'violet' | 'glacier'; label: string }> = [
  { id: 'ivory', label: '象牙白' },
  { id: 'violet', label: '星夜紫' },
  { id: 'glacier', label: '冰川蓝' }
];

export default function Index() {
  const safe = useImmersiveSafeArea();
  const [envVersion, setEnvVersion] = useState<NavigateMiniProgramEnvType>();
  const [themeId, setThemeId] = useState<'ivory' | 'violet' | 'glacier'>('ivory');
  const [vibrateOn, setVibrateOn] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const [mode, setMode] = useState<KeyboardMode>('26');
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState<Array<{ ch: string; kind: HitKind }>>([]);
  const typedRef = useRef(typed);
  const wordIdxRef = useRef(wordIdx);
  const [solved, setSolved] = useState(0);
  const [hits, setHits] = useState(0);
  const [total, setTotal] = useState(0);
  const [tip, setTip] = useState('按空白键打出拼音');
  const [tipKind, setTipKind] = useState<'idle' | HitKind>('idle');
  const [flashKey, setFlashKey] = useState('');
  const [flashKind, setFlashKind] = useState<HitKind | 'bs'>('perfect');
  const [targetHintKey, setTargetHintKey] = useState('');

  const taroRef = useRef<any>(null);
  const wordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kbTrayRectRef = useRef<{ left: number; top: number; width: number } | null>(null);

  useCardTaro((taro) => {
    taroRef.current = taro;
    const resolved = resolveNavigateMiniProgramEnvType(taro);
    setEnvVersion(resolved);
  });

  useEffect(() => () => {
    if (wordTimerRef.current) clearTimeout(wordTimerRef.current);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

  const triggerVibrate = (heavy = false) => {
    if (!vibrateOn) return;
    const taro = taroRef.current;
    if (!taro || typeof taro.vibrateShort !== 'function') return;
    try {
      Promise.resolve(taro.vibrateShort({ type: heavy ? 'heavy' : 'medium' })).catch(() => {});
    } catch (_) { /* noop */ }
  };

  const word = CARD_WORDS[wordIdx % CARD_WORDS.length];
  const letters = getTargetSequence(word, mode).split('');
  const acc = total > 0 ? Math.round((hits / total) * 100) : 100;

  const setKeyFlash = (k: string, kind: HitKind | 'bs', hint: string) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashKey(k);
    setFlashKind(kind);
    setTargetHintKey(hint);
    flashTimerRef.current = setTimeout(() => {
      setFlashKey('');
      setTargetHintKey('');
    }, kind === 'perfect' ? 220 : 380);
  };

  const advanceWord = () => {
    if (wordTimerRef.current) clearTimeout(wordTimerRef.current);
    wordTimerRef.current = null;
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashKey('');
    setTargetHintKey('');
    wordIdxRef.current = (wordIdxRef.current + 1) % CARD_WORDS.length;
    typedRef.current = [];
    setWordIdx(wordIdxRef.current);
    setTyped(typedRef.current);
    setTip('继续盲打');
    setTipKind('idle');
  };

  /* 作品卡规范仅允许 click 交互（postCard/click-only），故不做 touchstart。
     关键提速点：彻底移除旧版的 350ms 防重节流——节流会直接吞掉快速连按，
     现在每次点击都立即结算；按压视觉由 hoverClass 在原生层即时呈现。 */
  const handleTapKey = (kid: string) => {
    if (!safe.ready) return;
    if (wordTimerRef.current) advanceWord();
    const seq = getTargetSequence(CARD_WORDS[wordIdxRef.current], mode);
    const expected = seq[typedRef.current.length];
    if (!expected) return;
    const { kind } = classifyKeyHit(mode, kid, expected);
    const nextTyped = [...typedRef.current, { ch: kid, kind }];
    typedRef.current = nextTyped;
    setTyped(nextTyped);
    setTotal((v) => v + 1);
    if (kind === 'perfect') setHits((v) => v + 1);
    triggerVibrate(kind === 'miss');
    setKeyFlash(kid, kind, kind === 'perfect' ? '' : expected);

    if (kind === 'perfect') {
      setTip('命中！继续盲按');
      setTipKind('perfect');
    } else if (kind === 'near') {
      setTip('偏一键 · 绿框是正确键');
      setTipKind('near');
    } else {
      setTip('偏远 · 点右下角退格重敲');
      setTipKind('miss');
    }

    if (nextTyped.length === seq.length) {
      setSolved((v) => v + 1);
      setTip('完成一词');
      setTipKind('perfect');
      wordTimerRef.current = setTimeout(advanceWord, 220);
    }
  };

  const fireBackspace = () => {
    if (!safe.ready || wordTimerRef.current || typedRef.current.length === 0) return;
    typedRef.current = typedRef.current.slice(0, -1);
    setTyped(typedRef.current);
    setTip('已删去上一键');
    setTipKind('idle');
    triggerVibrate(false);
    setKeyFlash('backspace', 'bs', '');
  };

  const handleTapBackspace = () => fireBackspace();

  const swapMode = () => {
    if (!safe.ready) return;
    if (wordTimerRef.current) advanceWord();
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashKey('');
    setTargetHintKey('');
    typedRef.current = [];
    setTyped(typedRef.current);
    setMode(mode === '26' ? '9' : '26');
    setTip(mode === '26' ? '按九键输入拼音' : '按空白键打出拼音');
    setTipKind('idle');
  };

  const isDark = themeId !== 'ivory';
  const gamePath = useMemo(() => {
    const prefs = `mode=${mode}&vibrate=${vibrateOn ? '1' : '0'}&theme=${themeId}`;
    return `pages/index/index?open=solo&${prefs}`;
  }, [mode, vibrateOn, themeId]);

  const leftSafe = Math.max(4, Math.ceil(safe.left));
  /* 对齐参考版式：键盘几乎顶满卡片宽度，宿主右侧图标悬浮在键盘上方
     （参考图同样如此），右侧仅保留最小避让，键帽因此等比例放大。 */
  const rightSafe = Math.max(6, Math.min(12, Math.ceil(safe.right)));
  const compact = safe.availableHeight < 475;
  const tiny = safe.availableHeight < 395;
  const isNine = mode === '9';
  const rows = isNine ? T9_ROWS : QWERTY_ROWS;

  // Match the full game's grid. Both axes and all gaps use one scale factor.
  // 内层链路：solo-card 内边距 2 + 边框 1 + kb-tray 内边距 2 + 边框 1（每侧）。
  const gridWidth = safe.width - leftSafe - rightSafe - 2 * (2 + 1 + 2 + 1);
  const gridHeight = safe.availableHeight - (tiny ? 236 : compact ? 278 : 354);
  const unit = Math.max(1, Math.min(gridWidth / (isNine ? 4.74 : 11.53), gridHeight / (isNine ? 1.96 : 4.4)));
  const keyH = unit * (isNine ? 0.58 : 1.28);
  const gapX = unit * (isNine ? 0.1 : 0.17);
  const gapY = unit * (isNine ? 0.11 : 0.28);
  const sideGap = unit * 0.29;
  const sideW = 1.5 * (unit + gapX) - sideGap;
  const railH = keyH * 3 + gapY * 2;

  const getKeyClass = (kid: string) => {
    const parts = ['kb-key'];
    if (isDark) parts.push('kb-key-dark');
    if (isNine) parts.push('kb-key-nine');
    if (flashKey === kid) {
      if (flashKind === 'perfect') parts.push('kb-key-hit');
      else if (flashKind === 'near') parts.push('kb-key-near');
      else parts.push('kb-key-miss');
    } else if (targetHintKey === kid) {
      parts.push('kb-key-target');
    }
    return parts.join(' ');
  };

  const perRow = letters.length > 9 ? Math.ceil(letters.length / 2) : letters.length;
  const slotRows = letters.length > perRow ? [letters.slice(0, perRow), letters.slice(perRow)] : [letters];

  /* 键缝点击吸附：平台限定卡面仅 click 交互（postCard/click-only），
     点在键缝/键缘的 click 用坐标映射吸附到最近键，消除"点了没反应"的死区。 */
  const queryTrayRect = () => {
    const taro = taroRef.current;
    if (!taro || typeof taro.createSelectorQuery !== 'function') return;
    try {
      taro.createSelectorQuery().select('#kb-tray-card').boundingClientRect((rect: any) => {
        if (rect && rect.width > 0) kbTrayRectRef.current = rect;
      }).exec();
    } catch (_) { /* noop */ }
  };

  useEffect(() => {
    queryTrayRect();
  }, [unit, keyH, gapX, gapY, mode, compact, tiny, safe.width, safe.ready]);

  const mapTrayPoint = (clientX: number, clientY: number): string | null => {
    const rect = kbTrayRectRef.current;
    if (!rect || rect.width <= 0) return null;
    const scale = rect.width / (gridWidth + 6);
    if (!isFinite(scale) || scale <= 0) return null;
    const lx = (clientX - rect.left) / scale - 3; /* 左侧 = 边框1 + 托盘内边距2 */
    const ly = (clientY - rect.top) / scale - (1 + (compact ? 5 : 9));
    if (isNine) {
      const totalW = unit * 0.62 + gapX + 3 * unit + 2 * gapX + gapX + unit * 0.72;
      const gridStart = (gridWidth - totalW) / 2;
      const rowIdx = Math.round((ly - keyH / 2) / (keyH + gapY));
      if (rowIdx < 0 || rowIdx > 2) return null;
      const rowTop = rowIdx * (keyH + gapY);
      if (Math.abs(ly - (rowTop + keyH / 2)) > keyH / 2 + gapY * 0.8) return null;
      const keysStart = gridStart + unit * 0.62 + gapX;
      const cell = unit + gapX;
      const colIdx = Math.round((lx - keysStart) / cell);
      if (colIdx >= 0 && colIdx < 3) {
        const center = keysStart + colIdx * cell + unit / 2;
        if (Math.abs(lx - center) <= unit / 2 + gapX * 0.55) return T9_ROWS[rowIdx][colIdx];
        return null;
      }
      const bsStart = keysStart + 3 * unit + 2 * gapX + gapX;
      const bsCenter = bsStart + unit * 0.72 / 2;
      if (Math.abs(lx - bsCenter) <= unit * 0.72 / 2 + gapX * 0.8) return 'backspace';
      return null;
    }
    const rowH = keyH + gapY;
    const rowIdx = Math.round((ly - keyH / 2) / rowH);
    if (rowIdx < 0 || rowIdx > 2) return null;
    const rowTop = rowIdx * rowH;
    if (Math.abs(ly - (rowTop + keyH / 2)) > keyH / 2 + gapY * 0.8) return null;
    let start = 0; let count = 0; let keyList: string[] = []; let leadW = 0; let leadGap = 0;
    if (rowIdx === 0) {
      start = (gridWidth - (10 * unit + 9 * gapX)) / 2; count = 10; keyList = QWERTY_ROWS[0];
    } else if (rowIdx === 1) {
      start = (gridWidth - (9 * unit + 8 * gapX)) / 2; count = 9; keyList = QWERTY_ROWS[1];
    } else {
      const totalW = sideW * 2 + sideGap * 2 + 7 * unit + 6 * gapX;
      start = (gridWidth - totalW) / 2;
      leadW = sideW; leadGap = sideGap; count = 7; keyList = QWERTY_ROWS[2];
    }
    const cell = unit + gapX;
    const keysStart = start + leadW + leadGap;
    const colIdx = Math.round((lx - keysStart) / cell);
    if (rowIdx === 2) {
      const bsStart = keysStart + count * cell;
      const bsCenter = bsStart + sideW / 2;
      if (Math.abs(lx - bsCenter) <= sideW / 2 + gapX * 0.8 && lx >= bsStart - gapX * 0.6) return 'backspace';
    }
    if (colIdx < 0 || colIdx >= count) return null;
    const center = keysStart + colIdx * cell + unit / 2;
    if (Math.abs(lx - center) > unit / 2 + gapX * 0.55) return null;
    return keyList[colIdx];
  };

  const handleTrayClick = (e: any) => {
    if (e?.target?.dataset?.kid) return; /* 键帽自身的 onClick 已结算 */
    const touch = e?.changedTouches?.[0];
    const clientX = touch ? touch.clientX : e?.detail?.x;
    const clientY = touch ? touch.clientY : e?.detail?.y;
    if (typeof clientX !== 'number' || typeof clientY !== 'number') return;
    if (!kbTrayRectRef.current) queryTrayRect();
    const mapped = mapTrayPoint(clientX, clientY);
    if (!mapped) return;
    if (mapped === 'backspace') handleTapBackspace();
    else handleTapKey(mapped);
  };

  return (
    <View
      className="widget-root widget-root-immersive"
      __lynx_timing_flag="__lynx_timing_actual_fmp"
      style={isDark ? { backgroundColor: themeId === 'violet' ? '#120C24' : '#071728' } : undefined}
    >
      {!bgFailed && manifest.bgIvory ? (
        <Image
          className="immersive-bg-img"
          src={manifest.bgIvory}
          mode="aspectFill"
          style={isDark ? { opacity: 0.34 } : undefined}
          onError={() => setBgFailed(true)}
        />
      ) : (
        <View className="immersive-bg-fallback" />
      )}
      <View className="immersive-top-scrim" />
      <View className="immersive-bottom-scrim" />

      <View
        className="card-safe"
        style={{
          paddingTop: safe.top + (compact ? 3 : 8),
          paddingBottom: safe.bottom + 2,
          paddingLeft: leftSafe,
          paddingRight: rightSafe
        }}
      >
        {/* Top compact header */}
        <View className="card-header" style={{ marginBottom: compact ? 4 : 8 }}>
          <View className={isDark ? 'title-chip title-chip-dark' : 'title-chip'}>
            <Text className={isDark ? 'title-txt title-txt-dark' : 'title-txt'}>无字母盲打键盘</Text>
          </View>
          <View className="header-tools">
            <View
              className={vibrateOn ? 'mini-pill mini-pill-on' : isDark ? 'mini-pill mini-pill-dark' : 'mini-pill'}
              onClick={() => {
                if (!safe.ready) return;
                const next = !vibrateOn;
                setVibrateOn(next);
                if (next) {
                  const taro = taroRef.current;
                  try { Promise.resolve(taro?.vibrateShort?.({ type: 'medium' })).catch(() => {}); } catch (_) { /* noop */ }
                }
              }}
            >
              <Text className={vibrateOn ? 'mini-pill-txt mini-pill-txt-on' : isDark ? 'mini-pill-txt mini-pill-txt-dark' : 'mini-pill-txt'}>
                {vibrateOn ? '振开' : '振关'}
              </Text>
            </View>
            <View className={isDark ? 'mini-pill mini-pill-dark' : 'mini-pill'} onClick={() => { if (safe.ready) advanceWord(); }}>
              <Text className={isDark ? 'mini-pill-txt mini-pill-txt-dark' : 'mini-pill-txt'}>换个词</Text>
            </View>
          </View>
        </View>

        <View className={isDark ? 'solo-card solo-card-dark' : 'solo-card'} style={{ paddingTop: compact ? 4 : 9, paddingBottom: compact ? 4 : 9, marginBottom: compact ? 5 : 9 }}>
          <View className="solo-stat-row">
            <View className="mode-switch" onClick={swapMode}>
              <Text className="stat-left">{mode === '26' ? '试玩 · 切换 9 键' : '试玩 · 切换 26 键'}</Text>
            </View>
            <Text className={isDark ? 'stat-right stat-dark' : 'stat-right'}>{`${solved} 词 · 准确率 ${acc}%`}</Text>
          </View>

          <View className="word-area" style={{ marginBottom: compact ? 3 : 7 }}>
            <Text className={isDark ? 'word-big word-big-dark' : 'word-big'} style={{ fontSize: tiny ? 21 : compact ? 24 : 32, marginBottom: compact ? 2 : 5 }}>{word.text}</Text>
            <View className="slots-wrap" style={{ height: tiny ? 39 : compact ? 44 : 52 }}>
              {slotRows.map((row, rIdx) => {
                const baseIdx = rIdx === 0 ? 0 : perRow;
                return (
                  <View key={rIdx} className={rIdx < slotRows.length - 1 ? 'slot-row slot-row-gap' : 'slot-row'}>
                    {row.map((_, cIdx) => {
                      const gIdx = baseIdx + cIdx;
                      const item = typed[gIdx];
                      const isCur = gIdx === typed.length;
                      const cls = ['slot-box'];
                      if (isDark) cls.push('slot-box-dark');
                      if (item) {
                        if (item.kind === 'perfect') cls.push('slot-hit');
                        else if (item.kind === 'near') cls.push('slot-near');
                        else cls.push('slot-miss');
                      } else if (isCur) {
                        cls.push('slot-cur');
                      }
                      return (
                        <View key={gIdx} className={cls.join(' ')} style={{ height: tiny ? 17 : compact ? 20 : 24 }}>
                          <Text className={item ? `slot-ch slot-ch-${item.kind}${isDark ? '-dark' : ''}` : 'slot-ch'}>
                            {item ? item.ch.toUpperCase() : ''}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                );
              })}
            </View>
            <Text style={{ marginTop: compact ? 2 : 5 }} className={isDark ? 'tip-txt tip-dark' : tipKind === 'perfect' ? 'tip-txt tip-hit' : tipKind === 'near' ? 'tip-txt tip-near' : tipKind === 'miss' ? 'tip-txt tip-miss' : 'tip-txt'}>
              {`${mode === '9' ? '九键' : '全拼'} ${typed.length}/${letters.length} · ${tip}`}
            </Text>
          </View>

          <View id="kb-tray-card" className={isDark ? 'kb-tray kb-tray-dark' : 'kb-tray'} onClick={handleTrayClick} style={{ paddingTop: compact ? 5 : 9, paddingBottom: compact ? 5 : 7 }}>
            <View className="kb-grid">
              {isNine ? (
                <View className={isDark ? 'kb-side kb-rail kb-side-dark' : 'kb-side kb-rail'}
                  style={{ width: unit * 0.62, height: railH, marginRight: gapX }}>
                  {[0, 1, 2].map((n) => <View key={n} className={isDark ? 'rail-dot rail-dot-dark' : 'rail-dot'} />)}
                </View>
              ) : null}
              <View className="kb-stack">
                {rows.map((row, rowIndex) => (
                  <View key={rowIndex} className="kb-row" style={{ marginBottom: rowIndex === 2 ? 0 : gapY }}>
                    {!isNine && rowIndex === 2 ? (
                      <View className={isDark ? 'kb-side kb-side-dark' : 'kb-side'}
                        style={{ width: sideW, height: keyH, marginRight: sideGap }}>
                        <Text className={isDark ? 'kb-side-txt kb-side-txt-dark' : 'kb-side-txt'}>⇧</Text>
                      </View>
                    ) : null}
                    {row.map((kid, idx) => (
                      <View key={kid} data-kid={kid} className={getKeyClass(kid)}
                        hoverClass="kb-key-hover"
                        hoverStartTime={0}
                        hoverStayTime={60}
                        style={{ width: unit, height: keyH, marginRight: idx === row.length - 1 ? 0 : gapX }}
                        onClick={() => handleTapKey(kid)}>
                        {kid === 'f' || kid === 'j' || kid === '5' ? (
                          <View className={isDark ? 'home-bar home-bar-dark' : 'home-bar'} style={{ width: unit * 0.34 }} />
                        ) : null}
                      </View>
                    ))}
                    {!isNine && rowIndex === 2 ? (
                      <View data-kid="backspace" className={flashKey === 'backspace' ? 'kb-bs kb-bs-on' : 'kb-bs'}
                        hoverClass="kb-key-hover"
                        hoverStartTime={0}
                        hoverStayTime={60}
                        style={{ width: sideW, height: keyH, marginLeft: sideGap }}
                        onClick={handleTapBackspace}>
                        <Text className="kb-bs-txt">⌫</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
              {isNine ? (
                <View data-kid="backspace" className={flashKey === 'backspace' ? 'kb-bs kb-bs-on' : 'kb-bs'}
                  hoverClass="kb-key-hover"
                  hoverStartTime={0}
                  hoverStayTime={60}
                  style={{ width: unit * 0.72, height: railH, marginLeft: gapX, borderRadius: 10 }}
                  onClick={handleTapBackspace}>
                  <Text className="kb-bs-txt">⌫</Text>
                </View>
              ) : null}
            </View>
            {!compact ? (
              <View className="kb-legend">
                <Text className={isDark ? 'legend-txt legend-dark' : 'legend-txt'}>
                  <Text className="dot-hit">●</Text> 命中 <Text className="dot-near">●</Text> 偏一键 <Text className="dot-miss">●</Text> 偏远
                </Text>
                <Text className={isDark ? 'legend-txt legend-dark' : 'legend-txt'}>{mode === '9' ? '5 键定位' : 'F/J 定位'}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View className="theme-row" style={{ marginBottom: compact ? 5 : 10 }}>
          {THEMES.map((th, i) => {
            const selected = themeId === th.id;
            return (
              <View
                key={th.id}
                className={
                  (selected ? 'theme-btn theme-btn-on' : isDark ? 'theme-btn theme-btn-dark' : 'theme-btn') +
                  (i === THEMES.length - 1 ? ' theme-btn-last' : '')
                }
                style={{ height: compact ? 27 : 34 }}
                onClick={() => { if (safe.ready) setThemeId(th.id); }}
              >
                <Text className={selected ? 'theme-txt theme-txt-on' : isDark ? 'theme-txt theme-txt-dark' : 'theme-txt'}>{th.label}</Text>
              </View>
            );
          })}
        </View>
        <Button
          className="game-entry-btn"
          style={{ height: tiny ? 46 : compact ? 52 : 62 }}
          hideBorder
          openType="navigateToMiniProgram"
          disabled={!safe.ready || !envVersion}
          data-app-id={APP_ID}
          data-path={gamePath}
          data-env-version={envVersion}
          ariaLabel="进入游戏，26键/9键盲打挑战"
        >
          <View className="game-entry-inner">
            <View className="game-entry-left">
              <Text className="game-entry-title">进入完整游戏</Text>
              {!tiny ? <Text className="game-entry-sub">单机 15 词 · 26键 / 9键盲打</Text> : null}
            </View>
            <View className="game-entry-pill">
              <Text className="game-entry-pill-txt">{safe.ready && envVersion ? '进入 →' : '加载中…'}</Text>
            </View>
          </View>
        </Button>
      </View>
    </View>
  );
}
