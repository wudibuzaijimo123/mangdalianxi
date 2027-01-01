import {
  ROUND_SIZE,
  SOUNDS,
  THEMES,
  T9_ROWS,
  QWERTY_ROWS,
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
} from './blind-data';
import type { PkClient } from './pk-realtime';

export interface RoundRecord {
  mode: KeyboardMode;
  accuracy: number;
  durationSec: number;
  kps: number;
  score: number;
  grade: string;
  packLabel: string;
}

export interface PlayInit {
  ctx: CanvasRenderingContext2D;
  octx: CanvasRenderingContext2D;
  baseCanvas?: { width?: number; height?: number };
  overlayCanvas?: { width?: number; height?: number };
  width: number;
  height: number;
  topInset: number;
  themeId: ThemeId;
  mode: KeyboardMode;
  packIdx: number;
  soundId: SoundId;
  vibrationLevel: number;
  pk: PkClient | null;
  onSfx: (key: string) => void;
  onVibrate: (level: number) => void;
  onExit: () => void;
  onBoard: () => void;
  onFinish: (rec: RoundRecord) => void;
  onVibrationChange?: (level: number) => void;
}

interface Region {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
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
  keyBottom: string;
  track: string;
  soft: string;
  good: string;
  blue: string;
  isDark: boolean;
}

const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Hiragino Sans GB",sans-serif';
const MONO = '"DIN Alternate","SF Mono","Menlo","Consolas",monospace';

function palette(theme: ThemeId): Palette {
  if (theme === 'ivory') {
    return {
      panel: 'rgba(252,248,240,0.92)',
      border: 'rgba(110,101,88,0.22)',
      text: '#1c1917',
      sub: '#57534e',
      accent: '#B87328',
      accentDeep: '#9A5B13',
      btnBg: '#0f172a',
      btnText: '#FEF3C7',
      keyBorder: 'rgba(120,105,85,0.40)',
      keyShadow: 'rgba(155,140,118,0.55)',
      keyTop: '#FFFFFF',
      keyBottom: '#EFEAE0',
      track: 'rgba(120,105,85,0.16)',
      soft: 'rgba(232,225,212,0.72)',
      good: '#15803d',
      blue: '#1d4ed8',
      isDark: false
    };
  }
  const violet = theme === 'violet';
  return {
    panel: violet ? 'rgba(24,18,48,0.82)' : 'rgba(8,26,42,0.84)',
    border: 'rgba(255,255,255,0.14)',
    text: '#f8fafc',
    sub: '#cbd5e1',
    accent: '#F3C58B',
    accentDeep: '#F3C58B',
    btnBg: '#F3C58B',
    btnText: '#1f2937',
    keyBorder: 'rgba(255,255,255,0.14)',
    keyShadow: 'rgba(6,4,18,0.82)',
    keyTop: violet ? '#4a3a88' : '#1f4a68',
    keyBottom: violet ? '#2c2458' : '#14324a',
    track: 'rgba(255,255,255,0.14)',
    soft: 'rgba(255,255,255,0.08)',
    good: '#4ade80',
    blue: '#93c5fd',
    isDark: true
  };
}

export class PlayEngine {
  private ctx: CanvasRenderingContext2D;
  private octx: CanvasRenderingContext2D;
  private baseCanvas?: { width?: number; height?: number };
  private overlayCanvas?: { width?: number; height?: number };
  private lastBaseW = 0;
  private lastBaseH = 0;
  private baseRegions: Region[] = [];
  private overlayRegions: Region[] = [];
  private keyRects: Record<string, { x: number; y: number; w: number; h: number; r: number }> = {};
  private baseDirty = true;
  private lay: {
    pad: number;
    innerPad: number;
    topY: number;
    navH: number;
    packY: number;
    packH: number;
    sndY: number;
    sndH: number;
    pkBarY: number;
    pkBarH: number;
    cardY: number;
    cardH: number;
    statusY: number;
    statusH: number;
    promptY: number;
    promptH: number;
    kbY: number;
    kbH: number;
    actionsY: number;
    actH: number;
    themeY: number;
    themeH: number;
    resultH: number;
    pkMatch: boolean;
  } = {
    pad: 10, innerPad: 17, topY: 0, navH: 34, packY: 0, packH: 30, sndY: 0, sndH: 30,
    pkBarY: 0, pkBarH: 54, cardY: 0, cardH: 0, statusY: 0, statusH: 54,
    promptY: 0, promptH: 0, kbY: 0, kbH: 0, actionsY: 0, actH: 46, themeY: 0, themeH: 40,
    resultH: 0, pkMatch: false
  };
  private cachedWordKey = '';
  private cachedWordSize = 34;
  private cachedWordWidth = 0;
  private W: number;
  private H: number;
  private topInset: number;
  private dpr: number;
  private pk: PkClient | null;
  private onSfx: (key: string) => void;
  private onVibrate: (level: number) => void;
  private onExit: () => void;
  private onBoard: () => void;
  private onFinish: (rec: RoundRecord) => void;
  private onVibrationChange?: (level: number) => void;

  themeId: ThemeId;
  mode: KeyboardMode;
  packIdx: number;
  soundId: SoundId;
  vibrationLevel: number;

  private deck: WordItem[] = [];
  private wordIdx = 0;
  private typed: TypedKey[] = [];
  private wordsDone = 0;
  private totalKeys = 0;
  private perfectKeys = 0;
  private combo = 0;
  private startMs = 0;
  private complete = false;
  private endSec = 0;
  private endAcc = 100;
  private endKps = 0;
  private endScore = 0;
  private endGrade = '';
  private feedback = '';
  private feedbackKind: 'idle' | HitKind = 'idle';
  private flash: { id: string; targetId?: string; kind: HitKind; until: number } | null = null;
  private regions: Region[] = [];
  private dirty = true;
  private destroyed = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private wordTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(init: PlayInit) {
    this.ctx = init.ctx;
    this.octx = init.octx;
    this.baseCanvas = init.baseCanvas;
    this.overlayCanvas = init.overlayCanvas;
    this.W = init.width;
    this.H = init.height;
    this.topInset = init.topInset;
    this.dpr = 1;
    this.pk = init.pk;
    this.onSfx = init.onSfx;
    this.onVibrate = init.onVibrate;
    this.onExit = init.onExit;
    this.onBoard = init.onBoard;
    this.onFinish = init.onFinish;
    this.onVibrationChange = init.onVibrationChange;
    this.themeId = init.themeId;
    this.mode = init.mode;
    this.packIdx = init.packIdx;
    this.soundId = init.soundId;
    this.vibrationLevel = init.vibrationLevel;

    const pk = this.pk;
    if (pk && pk.state.active && (pk.state.phase === 'countdown' || pk.state.phase === 'playing' || pk.state.phase === 'finished')) {
      /* Joined an in-flight PK match: rebuild the same shuffled deck from room seed */
      this.packIdx = pk.state.packIndex;
      this.mode = (pk.state.me.mode === '9' ? '9' : '26') as KeyboardMode;
      this.resetRound(pk.state.seed);
      if (pk.state.phase === 'playing') this.startMs = Date.now();
      if (pk.state.phase === 'finished') {
        this.complete = true;
        const st = pk.state.me;
        this.endSec = st.durationSec;
        this.endAcc = st.accuracy;
        this.endKps = st.kps;
        this.endScore = st.pkScore;
        const g = computeGrade(st.accuracy, st.kps);
        this.endGrade = g.grade;
      }
    } else {
      this.resetRound();
    }
  }

  setDpr(dpr: number) {
    this.dpr = dpr;
    this.markDirty();
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), 100);
    this.render();
  }

  pause() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  resume() {
    if (this.destroyed) return;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 100);
    this.markDirty();
    this.render();
  }

  destroy() {
    this.destroyed = true;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.wordTimer) { clearTimeout(this.wordTimer); this.wordTimer = null; }
  }

  markDirty() {
    this.dirty = true;
    this.baseDirty = true;
  }

  renderNow() {
    this.baseDirty = true;
    this.dirty = true;
    this.render();
  }

  private pal(): Palette {
    return palette(this.themeId);
  }

  private pkMatch(): boolean {
    const pk = this.pk;
    return !!pk && pk.state.active && (pk.state.phase === 'countdown' || pk.state.phase === 'playing' || pk.state.phase === 'finished');
  }

  private pkPlaying(): boolean {
    return !!this.pk && this.pk.state.active && this.pk.state.phase === 'playing';
  }

  private resetRound(seed?: number) {
    if (this.wordTimer) { clearTimeout(this.wordTimer); this.wordTimer = null; }
    this.deck = shuffleWords(this.packIdx, seed);
    this.wordIdx = 0;
    this.typed = [];
    this.wordsDone = 0;
    this.totalKeys = 0;
    this.perfectKeys = 0;
    this.combo = 0;
    this.startMs = 0;
    this.complete = false;
    this.endSec = 0;
    this.endAcc = 100;
    this.endKps = 0;
    this.endScore = 0;
    this.endGrade = '';
    this.feedback = '直接点击无字母键位开始本轮 15 词挑战';
    this.feedbackKind = 'idle';
    this.flash = null;
    this.markDirty();
  }

  /* ---------- public config updates from React ---------- */
  setTheme(id: ThemeId) { this.themeId = id; this.markDirty(); }
  setSound(id: SoundId) { this.soundId = id; this.markDirty(); }
  setVibration(level: number) { this.vibrationLevel = level; this.markDirty(); }

  pkStart() {
    if (this.startMs === 0 && !this.complete) {
      this.startMs = Date.now();
      this.feedback = '开打！别让对手追上';
      this.feedbackKind = 'idle';
      this.dirty = true;
    }
  }

  /* ---------- timing ---------- */
  private lastTenth = -1;
  private draggingSlider = false;
  private vibTrack = { x: 0, w: 0 };

  private tick() {
    if (this.destroyed) return;
    const now = Date.now();
    let need = this.dirty;
    if (this.flash && now >= this.flash.until) {
      this.flash = null;
      need = true;
    }
    const pk = this.pk;
    if (pk && pk.state.active) {
      if (pk.state.phase === 'playing' && this.startMs === 0 && !this.complete) {
        this.startMs = now;
        need = true;
      }
      if (pk.state.phase === 'countdown') need = true;
      if (pk.state.phase === 'playing') need = true;
    }
    if (!this.complete && this.startMs > 0) {
      /* Only repaint the overlay when the displayed 0.1s digit actually changes */
      const tenth = Math.floor((now - this.startMs) / 100);
      if (tenth !== this.lastTenth) {
        this.lastTenth = tenth;
        need = true;
      }
    }
    if (need) this.render();
  }

  /* ---------- input (mobile touch + PC mouse + PC physical keyboard) ---------- */
  handleTouches(points: Array<{ x: number; y: number }>) {
    if (this.destroyed) return;
    this.draggingSlider = false;
    for (const p of points) {
      const hit = this.hitTest(p.x, p.y);
      if (!hit) continue;
      if (hit.id === 'vib:slider') {
        this.draggingSlider = true;
        this.setVibrationFromX(p.x);
      } else {
        this.dispatch(hit.id);
      }
    }
    this.render();
  }

  handleTouchMove(points: Array<{ x: number; y: number }>) {
    if (this.destroyed || !this.draggingSlider) return;
    const p = points[0];
    if (p) {
      this.setVibrationFromX(p.x);
      this.render();
    }
  }

  handleTouchEnd() {
    if (this.destroyed) return;
    if (this.draggingSlider) {
      this.draggingSlider = false;
      this.baseDirty = true;
      this.dirty = true;
      this.render();
    }
  }

  handleKeyDown(code: string, key: string): boolean {
    if (this.destroyed) return false;
    if (this.complete) {
      if ((code === 'Enter' || code === 'Space') && !this.pkMatch()) {
        this.resetRound();
        this.render();
        return true;
      }
      return false;
    }
    if (this.pkHalted()) return false;
    if (code === 'Backspace') {
      this.pressBackspace();
      this.render();
      return true;
    }
    if (code === 'Tab' && !this.pkMatch()) {
      this.skipWord();
      this.render();
      return true;
    }
    let targetId: string | null = null;
    if (this.mode === '26') {
      const lm = code.match(/^Key([A-Z])$/);
      if (lm) targetId = lm[1].toLowerCase();
      else if (/^[a-zA-Z]$/.test(key)) targetId = key.toLowerCase();
    } else {
      const nm = code.match(/^(?:Digit|Numpad)([1-9])$/);
      if (nm) targetId = nm[1];
      else if (/^[1-9]$/.test(key)) targetId = key;
    }
    if (targetId) {
      this.pressKey(targetId);
      this.render();
      return true;
    }
    return false;
  }

  private setVibrationFromX(x: number) {
    if (this.vibTrack.w <= 0) return;
    const ratio = Math.max(0, Math.min(1, (x - this.vibTrack.x) / this.vibTrack.w));
    const val = Math.round((ratio * 100) / 5) * 5;
    if (val === this.vibrationLevel) return;
    const prev = this.vibrationLevel;
    this.vibrationLevel = val;
    this.baseDirty = true;
    this.dirty = true;
    this.onVibrationChange?.(val);
    if (val > 0 && (prev === 0 || Math.floor(val / 25) !== Math.floor(prev / 25))) {
      this.onVibrate(val);
    }
  }

  private hitTest(x: number, y: number): Region | null {
    const lists = [this.overlayRegions, this.baseRegions];
    for (const list of lists) {
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
      }
    }
    return null;
  }

  private dispatch(id: string) {
    if (id.startsWith('key:')) {
      this.pressKey(id.slice(4));
      return;
    }
    if (id.startsWith('pack:')) {
      if (this.pkMatch()) return;
      this.packIdx = Number(id.slice(5)) || 0;
      this.resetRound();
      return;
    }
    if (id.startsWith('sound:')) {
      this.soundId = id.slice(6) as SoundId;
      this.baseDirty = true;
      this.playCurrentSound();
      return;
    }
    if (id.startsWith('theme:')) {
      this.themeId = id.slice(6) as ThemeId;
      this.baseDirty = true;
      return;
    }
    if (id.startsWith('vib:')) {
      if (id === 'vib:toggle') {
        this.vibrationLevel = this.vibrationLevel > 0 ? 0 : 50;
      } else {
        this.vibrationLevel = Number(id.slice(4)) || 0;
      }
      this.baseDirty = true;
      this.onVibrationChange?.(this.vibrationLevel);
      if (this.vibrationLevel > 0) this.onVibrate(this.vibrationLevel);
      return;
    }
    switch (id) {
      case 'back':
        this.onExit();
        break;
      case 'board':
        if (!this.pkMatch()) this.onBoard();
        break;
      case 'mode':
        if (!this.pkMatch()) {
          this.mode = this.mode === '26' ? '9' : '26';
          this.resetRound();
        }
        break;
      case 'bs':
        this.pressBackspace();
        break;
      case 'skip':
        if (!this.pkMatch()) this.skipWord();
        break;
      case 'swap':
        if (!this.pkMatch()) {
          this.mode = this.mode === '26' ? '9' : '26';
          this.resetRound();
        }
        break;
      case 'reset':
        if (!this.pkMatch()) this.resetRound();
        break;
      case 'again':
        this.resetRound();
        break;
      case 'pkRematch':
        if (this.pk && this.pk.state.active) this.pk.requestRematch(this.packIdx);
        break;
      case 'home':
        if (this.pk && this.pk.state.active) this.pk.leavePk();
        this.onExit();
        break;
      default:
        break;
    }
  }

  private playCurrentSound() {
    this.onSfx(this.soundId);
  }

  private pressBackspace() {
    if (this.complete || this.pkHalted()) return;
    /* Trigger sound & haptics synchronously for crisp zero-latency tactile feel */
    this.onSfx('backspace');
    this.onVibrate(this.vibrationLevel);
    if (this.typed.length > 0) this.typed = this.typed.slice(0, -1);
    this.feedbackKind = 'idle';
    this.feedback = '已删去上一键，重新盲按';
    this.flash = { id: 'backspace', kind: 'near', until: Date.now() + 140 };
    this.dirty = true;
  }

  private skipWord() {
    if (this.complete || this.pkHalted()) return;
    if (this.wordTimer) { clearTimeout(this.wordTimer); this.wordTimer = null; }
    this.wordIdx += 1;
    this.typed = [];
    this.flash = null;
    this.feedbackKind = 'idle';
    this.feedback = '已跳过当前词，继续冲刺';
    this.onSfx('backspace');
    this.onVibrate(this.vibrationLevel);
    this.dirty = true;
  }

  private pkHalted(): boolean {
    const pk = this.pk;
    if (!pk || !pk.state.active) return false;
    return pk.state.phase !== 'playing';
  }

  private currentWord(): WordItem {
    return this.deck[this.wordIdx % Math.max(1, this.deck.length)] || WORD_PACKS[0].words[0];
  }

  private pressKey(kid: string) {
    if (this.complete || this.pkHalted()) return;
    const word = this.currentWord();
    const targetSeq = getTargetSequence(word, this.mode);
    if (this.typed.length >= targetSeq.length) return;

    const now = Date.now();
    if (this.startMs === 0) this.startMs = now;
    const targetId = targetSeq[this.typed.length];
    const hit = classifyKeyHit(this.mode, kid, targetId);

    /* Fire sound & vibration immediately on tap instead of deferring behind full redraw */
    this.playCurrentSound();
    this.onVibrate(this.vibrationLevel);

    this.flash = { id: kid, targetId: hit.kind === 'perfect' ? undefined : targetId, kind: hit.kind, until: now + 180 };
    this.typed = this.typed.concat([{ pressed: kid, target: targetId, kind: hit.kind, dist: hit.dist }]);
    this.totalKeys += 1;
    if (hit.kind === 'perfect') this.perfectKeys += 1;
    this.combo = hit.kind === 'perfect' ? this.combo + 1 : 0;
    this.feedbackKind = hit.kind;
    if (hit.kind === 'perfect') this.feedback = this.combo >= 3 ? `精准命中 · ${this.combo} 连击！` : '精准命中';
    else if (hit.kind === 'near') this.feedback = '偏一键 · 就在相邻键位';
    else this.feedback = '偏远 · 点右下角退格可重敲';

    const liveSec = Math.max(0.1, (now - this.startMs) / 1000);
    const liveAcc = Math.round((this.perfectKeys / this.totalKeys) * 100);
    const liveKps = Number((this.totalKeys / liveSec).toFixed(1));

    if (this.typed.length >= targetSeq.length) {
      this.wordsDone += 1;
      if (this.wordsDone >= ROUND_SIZE) {
        this.finishRound(liveSec, liveAcc, liveKps);
        return;
      }
      this.onSfx('wordClear');
      if (this.pkPlaying() && this.pk) {
        this.pk.updateMyProgress({
          wordsDone: this.wordsDone,
          accuracy: liveAcc,
          durationSec: liveSec,
          kps: liveKps,
          pkScore: computeCompositeScore(liveAcc, liveKps),
          mode: this.mode,
          finished: false
        });
      }
      this.wordTimer = setTimeout(() => {
        this.wordTimer = null;
        if (this.complete || this.destroyed) return;
        this.wordIdx += 1;
        this.typed = [];
        this.flash = null;
        this.feedbackKind = 'idle';
        this.feedback = `第 ${this.wordsDone + 1} / ${ROUND_SIZE} 词 · 保持节奏`;
        this.dirty = true;
        this.render();
      }, 240);
    } else if (this.pkPlaying() && this.pk && this.totalKeys % 3 === 0) {
      this.pk.updateMyProgress({
        wordsDone: this.wordsDone,
        accuracy: liveAcc,
        durationSec: liveSec,
        kps: liveKps,
        pkScore: computeCompositeScore(liveAcc, liveKps),
        mode: this.mode,
        finished: false
      });
    }
    /* CRITICAL PERF FIX: only repaint the lightweight dynamic overlay on keystrokes — NEVER repaint the static base keyboard! */
    this.dirty = true;
  }

  private finishRound(sec: number, acc: number, kps: number) {
    if (this.wordTimer) { clearTimeout(this.wordTimer); this.wordTimer = null; }
    this.complete = true;
    this.endSec = Number(sec.toFixed(1));
    this.endAcc = acc;
    this.endKps = kps;
    this.endScore = computeCompositeScore(acc, kps);
    this.endGrade = computeGrade(acc, kps).grade;
    this.feedback = '本轮 15 词全部完成！';
    this.feedbackKind = 'perfect';
    this.onSfx('roundClear');
    const pk = this.pk;
    if (pk && pk.state.active) {
      pk.finishMyRound({
        wordsDone: ROUND_SIZE,
        accuracy: acc,
        durationSec: this.endSec,
        kps,
        pkScore: this.endScore,
        mode: this.mode,
        finished: true
      });
    }
    this.onFinish({
      mode: this.mode,
      accuracy: acc,
      durationSec: this.endSec,
      kps,
      score: this.endScore,
      grade: this.endGrade,
      packLabel: pk && pk.state.active ? '双人实时PK' : (WORD_PACKS[this.packIdx]?.label || '随机混抽')
    });
    this.markDirty();
  }

  /* ---------- drawing primitives ---------- */
  private rr(x: number, y: number, w: number, h: number, r: number) {
    const ctx = this.ctx;
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  private panel(x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string) {
    const ctx = this.ctx;
    const p = this.pal();
    this.rr(x, y, w, h, r);
    ctx.fillStyle = fill || p.panel;
    ctx.fill();
    if (stroke !== 'none') {
      ctx.lineWidth = 1;
      ctx.strokeStyle = stroke || p.border;
      ctx.stroke();
    }
  }

  private txt(s: string, x: number, y: number, size: number, color: string, weight: number | string = 400, align: CanvasTextAlign = 'left', mono = false) {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  }

  private measure(s: string, size: number, weight: number | string = 400, mono = false): number {
    this.ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
    return this.ctx.measureText(s).width;
  }

  private pill(x: number, y: number, w: number, h: number, label: string, bg: string, fg: string, stroke: string | null, size = 12, weight: number | string = 700, id?: string) {
    this.panel(x, y, w, h, h / 2, bg, stroke || 'none');
    this.txt(label, x + w / 2, y + h / 2 + size * 0.36, size, fg, weight, 'center');
    if (id) this.regions.push({ id, x, y, w, h });
  }

  private addRegion(id: string, x: number, y: number, w: number, h: number) {
    this.regions.push({ id, x, y, w, h });
  }

  /* ---------- rendering: static base canvas + dynamic overlay canvas ---------- */
  private render() {
    if (this.destroyed) return;
    const bw = Number(this.baseCanvas?.width) || 0;
    const bh = Number(this.baseCanvas?.height) || 0;
    if (bw > 0 && bh > 0 && (bw !== this.lastBaseW || bh !== this.lastBaseH)) {
      this.baseDirty = true;
    }
    if (this.baseDirty) {
      this.drawBase();
      this.lastBaseW = Number(this.baseCanvas?.width) || 0;
      this.lastBaseH = Number(this.baseCanvas?.height) || 0;
      this.baseDirty = false;
    }
    this.dirty = false;
    this.drawOverlay();
  }

  /* Bottom-anchored ergonomic layout modeled 1:1 on the original GitHub detail.js:
     - Top bar + word packs + sound/vibration sit cleanly under safe top inset.
     - One cohesive frosted studio card fills down to safeBottom (zero giant dead void at bottom!).
     - Inside the card, generous Theme Pills (40px) -> Action Buttons (46px) -> Exact Proportional Keyboard
       anchor comfortably to the lower thumb zone, while the target Chinese Word + Engraved Slots center
       cleanly in the spacious upper-middle studio area! */
  private computeLayout(pkMatch: boolean) {
    const pad = 10;
    const innerPad = pad + 8;
    const W = this.W;
    const H = this.H;
    const innerW = W - innerPad * 2;
    const compact = H < 700;

    const topY = this.topInset + 6;
    const navH = compact ? 30 : 34;
    const gapSm = compact ? 6 : 8;
    const packH = compact ? 27 : 30;
    const sndH = compact ? 28 : 30;
    const pkBarH = 54;

    const packY = topY + navH + gapSm;
    const sndY = packY + packH + gapSm;
    const pkBarY = topY + navH + gapSm;

    const cardY = pkMatch ? (pkBarY + pkBarH + gapSm) : (sndY + sndH + gapSm);
    const safeBottom = compact ? 10 : 18;
    const cardBottom = H - safeBottom;
    const cardH = Math.max(300, cardBottom - cardY);

    const statusY = cardY;
    const statusH = compact ? 48 : 54;

    const themeH = compact ? 36 : 42;
    const actH = compact ? 42 : 48;
    const innerGap = compact ? 8 : 11;

    const themeY = cardBottom - (compact ? 10 : 14) - themeH;
    const actionsY = themeY - innerGap - actH;

    let kbY = 0;
    let kbH = 0;
    let promptY = statusY + statusH;
    let promptH = 120;
    const resultH = Math.max(180, cardBottom - 12 - (statusY + statusH));

    if (!this.complete) {
      const baseKbH = this.measureKeyboard(innerW);
      const minPromptH = compact ? 104 : 122;
      const maxKbH = Math.max(148, actionsY - innerGap - (statusY + statusH) - minPromptH);
      kbH = Math.min(baseKbH, maxKbH);
      kbY = actionsY - innerGap - kbH;
      promptY = statusY + statusH;
      promptH = Math.max(minPromptH, kbY - promptY - 6);
    }

    this.lay = {
      pad,
      innerPad,
      topY,
      navH,
      packY,
      packH,
      sndY,
      sndH,
      pkBarY,
      pkBarH,
      cardY,
      cardH,
      statusY,
      statusH,
      promptY,
      promptH,
      kbY,
      kbH,
      actionsY,
      actH,
      themeY,
      themeH,
      resultH,
      pkMatch
    };
    return this.lay;
  }

  private drawBase() {
    const p = this.pal();
    const W = this.W;
    const H = this.H;
    const ctx = this.ctx;
    this.baseRegions = [];
    this.regions = this.baseRegions;
    this.keyRects = {};
    const bw = Number(this.baseCanvas?.width) || 0;
    const bh = Number(this.baseCanvas?.height) || 0;
    const sx = bw > 0 ? bw / W : this.dpr;
    const sy = bh > 0 ? bh / H : this.dpr;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (p.isDark) {
      ctx.fillStyle = this.themeId === 'violet' ? 'rgba(18,12,36,0.52)' : 'rgba(7,23,40,0.52)';
      ctx.fillRect(0, 0, W, H);
    }
    const pkMatch = this.pkMatch();
    const L = this.computeLayout(pkMatch);
    this.drawTopBar(L.topY, L.navH, L.pad, pkMatch);
    if (!pkMatch) {
      this.drawPackRow(L.packY, L.packH, L.pad);
      this.drawSoundRow(L.sndY, L.sndH, L.pad);
    }
    /* One cohesive frosted studio card anchored cleanly down to bottom safe margin */
    this.panel(L.pad, L.cardY, W - L.pad * 2, L.cardH, 20, p.panel, p.border);
    if (this.complete) return;
    const innerW = W - L.innerPad * 2;
    this.drawKeyboard(L.kbY, L.innerPad, innerW, L.kbH);
    this.drawActions(L.actionsY, L.actH, L.themeY, L.themeH, L.innerPad, innerW, pkMatch);
  }

  private drawOverlay() {
    const W = this.W;
    const H = this.H;
    const baseCtx = this.ctx;
    const octx = this.octx;
    this.ctx = octx;
    this.overlayRegions = [];
    this.regions = this.overlayRegions;
    const ow = Number(this.overlayCanvas?.width) || 0;
    const oh = Number(this.overlayCanvas?.height) || 0;
    const sx = ow > 0 ? ow / W : this.dpr;
    const sy = oh > 0 ? oh / H : this.dpr;
    octx.setTransform(sx, 0, 0, sy, 0, 0);
    octx.clearRect(0, 0, W, H);
    const L = this.lay;
    if (L.pkMatch) this.drawPkBar(L.pkBarY, L.pkBarH, L.pad);
    this.drawStatusOverlay(L.statusY, L.statusH, L.pad);
    if (this.complete) {
      this.drawResult(L.promptY, L.innerPad, W - L.innerPad * 2, L.resultH);
    } else {
      this.drawPromptOverlay(L.promptY, L.innerPad, W - L.innerPad * 2, L.promptH);
      this.drawFlashOverlay();
    }
    /* PK countdown overlay */
    if (this.pkMatch() && this.pk && this.pk.state.phase === 'countdown') {
      const st = this.pk.state;
      octx.fillStyle = 'rgba(10, 8, 6, 0.62)';
      octx.fillRect(0, 0, W, H);
      this.txt(`房间 ${st.roomCode} · 双方同步倒计时`, W / 2, H / 2 - 80, 14, '#FDE68A', 700, 'center');
      const num = st.countdownNum > 0 ? String(st.countdownNum) : 'GO';
      this.txt(num, W / 2, H / 2 + 30, 92, '#FFFBEB', 900, 'center');
      this.txt(`我方 ${this.mode} 键 · 对手 ${st.opp.mode} 键`, W / 2, H / 2 + 74, 13, '#FDE68A', 600, 'center');
    }
    this.ctx = baseCtx;
  }

  private drawTopBar(y: number, h: number, pad: number, pkMatch: boolean) {
    const p = this.pal();
    const W = this.W;
    if (pkMatch) {
      const bw0 = this.measure('退出 PK', 12, 700) + 20;
      this.pill(pad, y + 2, bw0, h - 4, '退出 PK', p.panel, p.text, p.border, 12, 700, 'home');
      const titleTxt = `PK 房 ${this.pk?.state.roomCode || ''}`;
      const titleW = this.measure(titleTxt, 15, 900) + 22;
      this.pill(W / 2 - titleW / 2, y + 2, titleW, h - 4, titleTxt, p.panel, p.text, p.border, 15, 900);
      const badgeW = this.measure(`${this.mode} 键对战`, 11, 800) + 18;
      this.pill(W - pad - badgeW, y + 3, badgeW, h - 6, `${this.mode} 键对战`, '#B87328', '#FFFBEB', null, 11, 800);
    } else {
      const bw0 = this.measure('‹ 返回', 13, 700) + 20;
      this.pill(pad, y + 2, bw0, h - 4, '‹ 返回', p.panel, p.text, p.border, 13, 700, 'back');
      const titleW = this.measure('无字盲打', 15, 900) + 18;
      this.pill(pad + bw0 + 6, y + 2, titleW, h - 4, '无字盲打', p.panel, p.text, p.border, 15, 900);
      const bw = this.measure('排行榜', 12, 700) + 20;
      const mw = this.measure(this.mode === '26' ? '26键⇄9键' : '9键⇄26键', 12, 700) + 18;
      const total = bw + 6 + mw;
      const bx = W - pad - total;
      this.pill(bx, y + 2, bw, h - 4, '排行榜', p.isDark ? 'rgba(255,255,255,0.16)' : '#1e293b', '#FEF3C7', null, 12, 700, 'board');
      this.pill(bx + bw + 6, y + 2, mw, h - 4, this.mode === '26' ? '26键⇄9键' : '9键⇄26键', p.isDark ? 'rgba(255,255,255,0.16)' : '#1e293b', '#FEF3C7', null, 12, 700, 'mode');
    }
  }

  private drawPackRow(y: number, h: number, pad: number) {
    const p = this.pal();
    const innerW = this.W - pad * 2;
    const gap = 5;
    const w = (innerW - gap * (WORD_PACKS.length - 1)) / WORD_PACKS.length;
    WORD_PACKS.forEach((pack, i) => {
      const x = pad + i * (w + gap);
      const selected = this.packIdx === i;
      const selBg = p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b';
      const selFg = p.isDark ? '#f8fafc' : '#FEF3C7';
      const label = w < 64 ? pack.label.slice(0, 2) : pack.label;
      this.pill(x, y, w, h, label, selected ? selBg : p.panel, selected ? selFg : p.sub, selected ? (p.isDark ? 'rgba(255,255,255,0.35)' : null) : p.border, 12, selected ? 700 : 600, `pack:${i}`);
    });
  }

  private drawSoundRow(y: number, h: number, pad: number) {
    const p = this.pal();
    const innerW = this.W - pad * 2;
    const gap = 5;
    const vibW = Math.min(120, Math.round(innerW * 0.33));
    const w = (innerW - vibW - gap * SOUNDS.length) / SOUNDS.length;
    SOUNDS.forEach((sd, i) => {
      const x = pad + i * (w + gap);
      const selected = this.soundId === sd.id;
      const lbl = w < 72 ? sd.label.slice(0, 2) : ('♪ ' + sd.label.slice(0, 2));
      this.pill(x, y, w, h, lbl, selected ? (p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b') : p.panel, selected ? '#FFFBEB' : p.sub, selected ? (p.isDark ? 'rgba(255,255,255,0.35)' : null) : p.border, 12, selected ? 700 : 600, `sound:${sd.id}`);
    });

    /* 振动滑块（与网页版一致：最左关闭，向右越强；支持点击/拖动） */
    const vx = pad + innerW - vibW;
    this.panel(vx, y, vibW, h, h / 2, p.panel, p.border);
    const tx = vx + 11;
    const tw = Math.max(42, vibW - 58);
    const ty = y + h / 2;
    this.panel(tx, ty - 2, tw, 4, 2, p.track, 'none');
    const ratio = Math.max(0, Math.min(1, this.vibrationLevel / 100));
    if (this.vibrationLevel > 0) {
      this.panel(tx, ty - 2, Math.max(4, tw * ratio), 4, 2, p.isDark ? p.accent : '#C78322', 'none');
    }
    const thumbX = tx + tw * ratio;
    this.ctx.beginPath();
    this.ctx.arc(thumbX, ty, 7, 0, Math.PI * 2);
    this.ctx.fillStyle = this.vibrationLevel > 0 ? '#B87328' : (p.isDark ? '#64748b' : '#b3a898');
    this.ctx.fill();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = p.isDark ? '#1e293b' : '#FFFFFF';
    this.ctx.stroke();
    this.vibTrack = { x: tx - 6, w: tw + 12 };
    const vibLabelTxt = this.vibrationLevel <= 0 ? '关' : this.vibrationLevel <= 25 ? '弱' : this.vibrationLevel <= 50 ? '中' : this.vibrationLevel <= 75 ? '强' : '极强';
    this.txt(`振${vibLabelTxt}`, vx + vibW - 8, ty + 4, 11, p.sub, 700, 'right');
    this.addRegion('vib:slider', vx, y - 4, vibW, h + 8);
  }

  private drawPkBar(y: number, h: number, pad: number) {
    const p = this.pal();
    const pk = this.pk;
    if (!pk) return;
    const st = pk.state;
    const w = this.W - pad * 2;
    this.panel(pad, y, w, h, 14, p.panel, this.themeId === 'ivory' ? '#C78322' : p.border);
    const me = st.me;
    const opp = st.opp;
    this.txt('我方', pad + 10, y + 19, 12, p.accentDeep, 800);
    this.txt(`${me.wordsDone}/${ROUND_SIZE} · ${me.accuracy}%${me.finished ? ' · 完赛' : ''}`, pad + 38, y + 19, 12, p.text, 700, 'left', true);
    this.txt('VS', this.W / 2, y + 19, 12, p.accent, 900, 'center');
    const oppTxt = `${opp.finished ? '完赛 · ' : ''}${opp.wordsDone}/${ROUND_SIZE} · ${opp.accuracy}%`;
    this.txt(oppTxt, this.W - pad - 10, y + 19, 12, p.text, 700, 'right', true);
    this.txt('对手', this.W - pad - 10 - this.measure(oppTxt, 12, 700, true) - 6, y + 19, 12, p.blue, 800, 'right');
    const segW = (w - 20 - (ROUND_SIZE - 1) * 2) / ROUND_SIZE;
    for (let i = 0; i < ROUND_SIZE; i++) {
      const sx = pad + 10 + i * (segW + 2);
      this.panel(sx, y + 29, segW, 5, 2.5, i < me.wordsDone ? (p.isDark ? p.accent : '#B87328') : p.track, 'none');
      this.panel(sx, y + 39, segW, 5, 2.5, i < opp.wordsDone ? (p.isDark ? p.blue : '#2563eb') : p.track, 'none');
    }
  }

  private drawStatusOverlay(y: number, h: number, pad: number) {
    const p = this.pal();
    const w = this.W - pad * 2;
    const now = Date.now();
    const elapsed = this.complete ? this.endSec : this.startMs > 0 ? Math.max(0, (now - this.startMs) / 1000) : 0;
    const acc = this.complete ? this.endAcc : this.totalKeys > 0 ? Math.round((this.perfectKeys / this.totalKeys) * 100) : 100;

    const lineY = y + Math.round(h * 0.56);
    this.txt(`用时 ${elapsed.toFixed(1)}s`, pad + 14, lineY, 14, p.accentDeep, 800, 'left', true);
    this.txt(`准确率 ${acc}%`, pad + w * 0.38, lineY, 14, acc >= 85 ? (p.isDark ? '#4ade80' : '#15803d') : acc >= 65 ? p.accentDeep : '#e11d48', 800, 'left', true);
    this.txt(`本轮 ${this.wordsDone} / ${ROUND_SIZE} 词`, pad + w - 14, lineY, 13, p.sub, 700, 'right', true);

    const segW = (w - 28 - (ROUND_SIZE - 1) * 3) / ROUND_SIZE;
    const dashY = y + h - 8;
    for (let i = 0; i < ROUND_SIZE; i++) {
      const sx = pad + 14 + i * (segW + 3);
      const bg = i < this.wordsDone ? (p.isDark ? p.accent : '#15803d') : i === this.wordsDone && !this.complete ? '#C78322' : p.track;
      this.panel(sx, dashY, segW, 4, 2, bg, 'none');
    }
  }

  private drawPromptOverlay(y: number, pad: number, w: number, h: number) {
    const p = this.pal();
    const word = this.currentWord();
    const targetSeq = getTargetSequence(word, this.mode);
    const cx = this.W / 2;

    const cacheKey = `${word.text}|${w}`;
    if (this.cachedWordKey !== cacheKey) {
      let sz = 36;
      while (sz > 22 && this.measure(word.text, sz, 900) > w - 16) sz -= 2;
      this.cachedWordKey = cacheKey;
      this.cachedWordSize = sz;
      this.cachedWordWidth = this.measure(word.text, sz, 900);
    }
    const size = this.cachedWordSize;
    const tw = this.cachedWordWidth;

    const list = targetSeq.split('');
    const perRow = list.length > 10 ? Math.ceil(list.length / 2) : list.length;
    const rows = list.length > perRow ? [list.slice(0, perRow), list.slice(perRow)] : [list];
    const sw = perRow >= 10 ? 22 : 25;
    const sh = 28;
    const gap = 5;
    const slotsH = rows.length * sh + (rows.length - 1) * 5;
    const blockH = size + 16 + slotsH + 24;
    const blockTop = y + Math.max(8, Math.round((h - blockH) * 0.46));

    const wordBase = blockTop + size;
    this.txt(word.text, cx, wordBase, size, p.text, 900, 'center');
    if (!p.isDark) {
      this.panel(cx - Math.min(tw, 80) / 2, wordBase + 6, Math.min(tw, 80), 2.5, 1.25, 'rgba(199,131,34,0.72)', 'none');
    }

    const slotTop = wordBase + 16;
    rows.forEach((row, rIdx) => {
      const base = rIdx === 0 ? 0 : perRow;
      const rowW = row.length * sw + (row.length - 1) * gap;
      let sx = cx - rowW / 2;
      const yy = slotTop + rIdx * (sh + 5);
      row.forEach((_, cIdx) => {
        const gIdx = base + cIdx;
        const item = this.typed[gIdx];
        const isCur = gIdx === this.typed.length;
        let fill = p.soft;
        let stroke = p.border;
        let lw = 1;
        let tc = p.text;
        if (item) {
          if (item.kind === 'perfect') { fill = 'rgba(22,163,74,0.16)'; stroke = '#15803D'; lw = 1.5; tc = p.isDark ? '#86efac' : '#15803d'; }
          else if (item.kind === 'near') { fill = 'rgba(222,156,88,0.22)'; stroke = '#B87328'; lw = 1.5; tc = p.isDark ? '#fcd34d' : '#92400e'; }
          else { fill = 'rgba(220,38,38,0.14)'; stroke = '#DC2626'; lw = 1.5; tc = p.isDark ? '#fca5a5' : '#b91c1c'; }
        } else if (isCur) {
          fill = p.isDark ? 'rgba(243,197,139,0.16)' : 'rgba(255,242,214,0.94)';
          stroke = '#B87328';
          lw = 2;
        }
        this.rr(sx, yy, sw, sh, 6);
        this.ctx.fillStyle = fill;
        this.ctx.fill();
        this.ctx.lineWidth = lw;
        this.ctx.strokeStyle = stroke;
        this.ctx.stroke();
        if (item) this.txt(item.pressed.toUpperCase(), sx + sw / 2, yy + sh / 2 + 4, 13, tc, 800, 'center', true);
        sx += sw + gap;
      });
    });

    const hintY = slotTop + slotsH + 22;
    const modeLabel = this.mode === '9' ? '九键' : '全拼';
    let hintColor = p.sub;
    if (this.feedbackKind === 'perfect') hintColor = p.isDark ? '#86efac' : '#15803d';
    else if (this.feedbackKind === 'near') hintColor = p.accentDeep;
    else if (this.feedbackKind === 'miss') hintColor = p.isDark ? '#fca5a5' : '#dc2626';
    const hint = `${modeLabel} ${this.typed.length}/${targetSeq.length} · ${this.feedback}`;
    this.txt(hint, cx, hintY, 12, hintColor, 600, 'center');
  }

  /* Exact proportional keyboard geometry copied from the original web buildKeyboardLayout:
     26-key: unit = (W - 2*padX) / (10 + 9*0.17), keyH = 1.28u, gapY = 0.28u, F/J homing, wide Shift/Backspace.
     9-key:  unitW = 4.74u, keyH = 0.58u, gapX = 0.10u, gapY = 0.11u, rail 0.62u, Backspace 0.72u. */
  private baseKbLayout(cx: number, topY: number, width: number) {
    const padX = 10;
    const padTop = 14;
    const legendH = 44;
    if (this.mode === '9') {
      const unitsW9 = 4.74;
      const kw = (width - padX * 2) / unitsW9;
      const kH = Math.round(kw * 0.58);
      const gapX = Math.round(kw * 0.10);
      const gapY = Math.round(kw * 0.11);
      const railW = Math.round(kw * 0.62);
      const bsW = Math.round(kw * 0.72);
      const kWi = Math.round(kw);
      const totalInner = railW + gapX + kWi * 3 + gapX * 2 + gapX + bsW;
      const startX = Math.round(cx - totalInner / 2);
      const gridStartX = startX + railW + gapX;
      const gridH = kH * 3 + gapY * 2;
      const keys: Array<{ id: string; x: number; y: number; w: number; h: number; home: boolean }> = [];
      T9_ROWS.forEach((row, rIdx) => {
        row.forEach((kid, cIdx) => {
          keys.push({
            id: kid,
            x: gridStartX + cIdx * (kWi + gapX),
            y: topY + padTop + rIdx * (kH + gapY),
            w: kWi,
            h: kH,
            home: kid === '5'
          });
        });
      });
      return {
        height: padTop + gridH + legendH,
        keys,
        rail: { x: startX, y: topY + padTop, w: railW, h: gridH },
        backspace: { x: gridStartX + kWi * 3 + gapX * 3, y: topY + padTop, w: bsW, h: gridH }
      };
    }
    const gapRatioX = 0.17;
    const keyRatioH = 1.28;
    const gapRatioY = 0.28;
    const unitsW26 = 10 + 9 * gapRatioX;
    const u = (width - padX * 2) / unitsW26;
    const qW = Math.floor(u);
    const qGapX = Math.max(4, Math.round(u * gapRatioX));
    const qH = Math.round(u * keyRatioH);
    const qGapY = Math.max(8, Math.round(u * gapRatioY));
    const stepX = qW + qGapX;
    const row0W = qW * 10 + qGapX * 9;
    const row0X = Math.round(cx - row0W / 2);
    const row0Right = row0X + row0W;
    const row1W = qW * 9 + qGapX * 8;
    const row1X = Math.round(cx - row1W / 2);
    const row1Y = topY + padTop + qH + qGapY;
    const row2W = qW * 7 + qGapX * 6;
    const row2X = Math.round(cx - row2W / 2);
    const row2Y = topY + padTop + (qH + qGapY) * 2;
    const keys: Array<{ id: string; x: number; y: number; w: number; h: number; home: boolean }> = [];
    for (let c0 = 0; c0 < 10; c0++) keys.push({ id: QWERTY_ROWS[0][c0], x: row0X + c0 * stepX, y: topY + padTop, w: qW, h: qH, home: false });
    for (let c1 = 0; c1 < 9; c1++) keys.push({ id: QWERTY_ROWS[1][c1], x: row1X + c1 * stepX, y: row1Y, w: qW, h: qH, home: QWERTY_ROWS[1][c1] === 'f' || QWERTY_ROWS[1][c1] === 'j' });
    for (let c2 = 0; c2 < 7; c2++) keys.push({ id: QWERTY_ROWS[2][c2], x: row2X + c2 * stepX, y: row2Y, w: qW, h: qH, home: false });
    const sideGap = Math.max(8, Math.round(qGapX * 1.35));
    const shift = { x: row0X, y: row2Y, w: Math.max(qW, row2X - sideGap - row0X), h: qH };
    const bsX = row2X + row2W + sideGap;
    const backspace = { x: bsX, y: row2Y, w: Math.max(qW, row0Right - bsX), h: qH };
    return {
      height: padTop + qH * 3 + qGapY * 2 + legendH,
      keys,
      shift,
      backspace
    };
  }

  private measureKeyboard(width: number): number {
    return this.baseKbLayout(width / 2, 0, width).height;
  }

  private drawKeyboard(y: number, pad: number, width: number, height: number) {
    const p = this.pal();
    const baseH = this.measureKeyboard(width);
    const s = Math.min(1, height / baseH);
    const cx = pad + width / 2;
    const base = this.baseKbLayout(cx, 0, width);
    const sx = (v: number) => cx + (v - cx) * s;
    const sy = (v: number) => y + v * s;
    const sw = (v: number) => v * s;

    this.panel(pad, y, width, height, 16, p.isDark ? 'rgba(15,23,42,0.86)' : 'rgba(228,220,206,0.94)', p.border);

    const drawKeyBase = (x: number, yy: number, w: number, h: number, r: number, kid: string, home: boolean) => {
      this.rr(x, yy + 3 * s, w, h, r);
      this.ctx.fillStyle = p.keyShadow;
      this.ctx.fill();
      this.rr(x, yy, w, h, r);
      this.ctx.fillStyle = p.isDark ? p.keyTop : '#FCFAF5';
      this.ctx.fill();
      this.ctx.lineWidth = 1;
      this.ctx.strokeStyle = p.keyBorder;
      this.ctx.stroke();
      if (p.isDark) {
        this.ctx.fillStyle = p.keyBottom;
        this.ctx.fillRect(x + 3 * s, yy + h - 5 * s, w - 6 * s, 2.5 * s);
      }
      if (home) {
        const bw = Math.max(10 * s, w * 0.34);
        const homeY = this.mode === '9' ? yy + h / 2 - 1.25 * s : yy + h - 9 * s;
        this.panel(x + (w - bw) / 2, homeY, bw, 2.5 * s, 1.25 * s, p.isDark ? '#cbd5e1' : '#8c8374', 'none');
      }
      this.keyRects[kid] = { x, y: yy, w, h, r };
      this.addRegion(`key:${kid}`, x, yy, w, h);
    };

    base.keys.forEach((k) => {
      const radius = this.mode === '9' ? 12 * s : 6 * s;
      drawKeyBase(sx(k.x), sy(k.y), sw(k.w), sw(k.h), radius, k.id, k.home);
    });

    if (base.shift) {
      this.panel(sx(base.shift.x), sy(base.shift.y), sw(base.shift.w), sw(base.shift.h), 6 * s, p.isDark ? 'rgba(30,41,59,0.8)' : 'rgba(214,206,192,0.95)', p.keyBorder);
      this.txt('⇧', sx(base.shift.x) + sw(base.shift.w) / 2, sy(base.shift.y) + sw(base.shift.h) / 2 + 5 * s, 13 * s, p.sub, 700, 'center');
    }
    const bs = base.backspace;
    const bx = sx(bs.x);
    const by = sy(bs.y);
    const bw = sw(bs.w);
    const bh = sw(bs.h);
    this.rr(bx, by + 3 * s, bw, bh, 10 * s);
    this.ctx.fillStyle = p.keyShadow; this.ctx.fill();
    this.rr(bx, by, bw, bh, 10 * s);
    this.ctx.fillStyle = '#E9C787'; this.ctx.fill();
    this.ctx.lineWidth = 1; this.ctx.strokeStyle = 'rgba(166,108,48,0.5)'; this.ctx.stroke();
    this.txt('⌫', bx + bw / 2, by + bh / 2 + 6 * s, 17 * s, '#2B1F0A', 700, 'center');
    this.keyRects.backspace = { x: bx, y: by, w: bw, h: bh, r: 10 * s };
    this.addRegion('bs', bx, by, bw, bh);

    if (base.rail) {
      this.panel(sx(base.rail.x), sy(base.rail.y), sw(base.rail.w), sw(base.rail.h), 12 * s, p.isDark ? 'rgba(30,41,59,0.8)' : 'rgba(214,206,192,0.95)', p.keyBorder);
      for (let i = 0; i < 3; i++) {
        this.ctx.beginPath();
        this.ctx.arc(sx(base.rail.x) + sw(base.rail.w) / 2, sy(base.rail.y) + sw(base.rail.h) * (0.25 + i * 0.25), 2 * s, 0, Math.PI * 2);
        this.ctx.fillStyle = p.sub; this.ctx.fill();
      }
    }

    const ly = y + height - 18 * s;
    const lx = pad + 14;
    const dot = (dx: number, color: string, label: string) => {
      this.ctx.beginPath();
      this.ctx.arc(dx, ly - 3 * s, 3 * s, 0, Math.PI * 2);
      this.ctx.fillStyle = color; this.ctx.fill();
      this.txt(label, dx + 6 * s, ly, 11 * s, p.sub, 500);
      return dx + 6 * s + this.measure(label, 11 * s, 500) + 8 * s;
    };
    let dx = lx;
    dx = dot(dx, p.isDark ? '#4ade80' : '#16a34a', '命中');
    dx = dot(dx, '#C78322', '偏一键');
    dx = dot(dx, '#e11d48', '偏远');
    this.txt(this.mode === '26' ? 'F/J 定位凸起' : '5 键中央定位', pad + width - 14, ly, 11 * s, p.sub, 500, 'right');
  }

  /* Overlay-only key feedback so tapping never repaints the static keyboard layer */
  private drawFlashOverlay() {
    const now = Date.now();
    const f = this.flash && this.flash.until > now ? this.flash : null;
    if (!f) return;
    const paint = (id: string, kind: HitKind | 'target' | 'bs') => {
      const r = this.keyRects[id];
      if (!r) return;
      this.rr(r.x, r.y, r.w, r.h, r.r);
      if (kind === 'perfect') {
        this.ctx.fillStyle = 'rgba(187,247,208,0.95)'; this.ctx.fill();
        this.ctx.lineWidth = 2; this.ctx.strokeStyle = '#16a34a'; this.ctx.stroke();
      } else if (kind === 'near' || kind === 'bs') {
        this.ctx.fillStyle = 'rgba(253,230,138,0.95)'; this.ctx.fill();
        this.ctx.lineWidth = 2; this.ctx.strokeStyle = '#b45309'; this.ctx.stroke();
      } else if (kind === 'miss') {
        this.ctx.fillStyle = 'rgba(254,202,202,0.95)'; this.ctx.fill();
        this.ctx.lineWidth = 2; this.ctx.strokeStyle = '#dc2626'; this.ctx.stroke();
      } else {
        this.ctx.fillStyle = 'rgba(236,253,245,0.92)'; this.ctx.fill();
        this.ctx.setLineDash([4, 3]);
        this.ctx.lineWidth = 2; this.ctx.strokeStyle = '#16a34a'; this.ctx.stroke();
        this.ctx.setLineDash([]);
      }
    };
    if (f.id === 'backspace') paint('backspace', 'bs');
    else paint(f.id, f.kind);
    if (f.targetId) paint(f.targetId, 'target');
  }

  private drawActions(y: number, bh: number, thY: number, thH: number, pad: number, w: number, pkMatch: boolean) {
    const p = this.pal();
    const gap = 8;
    if (pkMatch) {
      const w1 = Math.floor((w - gap) * 0.40);
      const w2 = w - gap - w1;
      this.panel(pad, y, w1, bh, 14, p.soft, p.border);
      this.txt('PK 同题中', pad + w1 / 2, y + bh / 2 + 5, 14, p.sub, 700, 'center');
      this.panel(pad + w1 + gap, y, w2, bh, 14, p.soft, p.border);
      this.txt(`锁定 ${this.mode} 键对战`, pad + w1 + gap + w2 / 2, y + bh / 2 + 5, 14, p.accentDeep, 800, 'center');
    } else {
      /* Exact GitHub detail.js balanced proportions: 27% 换个词 | 46% 切换键盘(主按钮) | 27% 换新轮 */
      const w1 = Math.floor((w - gap * 2) * 0.27);
      const w2 = Math.floor((w - gap * 2) * 0.46);
      const w3 = w - gap * 2 - w1 - w2;
      const items = [
        { id: 'skip', label: '换个词', x: pad, bw: w1, primary: false },
        { id: 'swap', label: this.mode === '26' ? '切换 9 键 →' : '切换 26 键 →', x: pad + w1 + gap, bw: w2, primary: true },
        { id: 'reset', label: '换新轮', x: pad + w1 + w2 + gap * 2, bw: w3, primary: false }
      ];
      items.forEach((it) => {
        this.panel(it.x, y, it.bw, bh, 14, it.primary ? (p.isDark ? p.btnBg : '#1e293b') : p.soft, it.primary ? 'none' : p.border);
        this.txt(it.label, it.x + it.bw / 2, y + bh / 2 + 5, 15, it.primary ? (p.isDark ? p.btnText : '#FEF3C7') : p.text, 800, 'center');
        this.addRegion(it.id, it.x, y, it.bw, bh);
      });
    }
    const tw = (w - gap * 2) / 3;
    THEMES.forEach((th, i) => {
      const x = pad + i * (tw + gap);
      const selected = this.themeId === th.id;
      this.panel(x, thY, tw, thH, thH / 2, selected ? (p.isDark ? 'rgba(255,255,255,0.22)' : '#1e293b') : p.soft, selected ? (p.isDark ? 'rgba(255,255,255,0.35)' : 'none') : p.border);
      this.txt(th.label, x + tw / 2, thY + thH / 2 + 5, 14, selected ? '#FEF3C7' : p.sub, selected ? 800 : 600, 'center');
      this.addRegion(`theme:${th.id}`, x, thY, tw, thH);
    });
  }

  private drawResult(y: number, pad: number, w: number, h: number) {
    const p = this.pal();
    this.panel(pad, y, w, h, 18, p.panel, p.border);
    const pk = this.pk;
    const pkActive = !!pk && pk.state.active;
    const cx = this.W / 2;

    if (pkActive && pk) {
      const me = pk.state.me;
      const opp = pk.state.opp;
      const myScore = me.pkScore || this.endScore;
      const oppScore = opp.pkScore || 0;
      const bothDone = me.finished && opp.finished;
      const title = !opp.finished ? '已完成 · 等待对手完赛…' : myScore > oppScore ? '你赢了！' : myScore < oppScore ? '惜败对手' : '势均力敌平局';
      this.txt(title, cx, y + 34, 20, bothDone && myScore >= oppScore ? p.good : p.accentDeep, 900, 'center');

      const cardW = (w - 12 - 20) / 2;
      const cardY = y + 50;
      const cardH = 92;
      /* me */
      let x = pad + 10;
      this.panel(x, cardY, cardW, cardH, 12, p.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)', this.themeId === 'ivory' ? '#C78322' : p.border);
      this.txt(`我方 (${me.mode}键)`, x + 10, cardY + 20, 11, p.accentDeep, 800);
      this.txt(`${myScore}分`, x + 10, cardY + 50, 24, p.text, 900, 'left', true);
      this.txt(`${me.accuracy}% · ${me.durationSec.toFixed(1)}s · ${me.kps}键/秒`, x + 10, cardY + 74, 10, p.sub, 600, 'left', true);
      /* opp */
      x = pad + 10 + cardW + 12;
      this.panel(x, cardY, cardW, cardH, 12, p.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.9)', p.border);
      this.txt(`对手 (${opp.mode}键)`, x + 10, cardY + 20, 11, p.blue, 800);
      this.txt(opp.finished ? `${oppScore}分` : '—', x + 10, cardY + 50, 24, p.text, 900, 'left', true);
      this.txt(opp.finished ? `${opp.accuracy}% · ${opp.durationSec.toFixed(1)}s · ${opp.kps}键/秒` : `进行中 ${opp.wordsDone}/${ROUND_SIZE}`, x + 10, cardY + 74, 10, p.sub, 600, 'left', true);

      const by = Math.min(y + h - 96, cardY + cardH + 14);
      const bw = (w - 20 - 10) / 2;
      this.panel(pad + 10, by, bw, 36, 12, p.btnBg, 'none');
      this.txt('再来一局', pad + 10 + bw / 2, by + 23, 13, p.btnText, 800, 'center');
      this.addRegion('pkRematch', pad + 10, by, bw, 36);
      this.panel(pad + 10 + bw + 10, by, bw, 36, 12, p.isDark ? 'rgba(255,255,255,0.08)' : '#FCF8F0', p.border);
      this.txt('返回主页', pad + 10 + bw + 10 + bw / 2, by + 23, 13, p.text, 700, 'center');
      this.addRegion('home', pad + 10 + bw + 10, by, bw, 36);
      return;
    }

    const grade = computeGrade(this.endAcc, this.endKps);
    const contentTop = y + Math.max(20, Math.round((h - 190) * 0.36));
    /* grade pill */
    const gp = `${grade.grade} 级 · ${grade.title}`;
    const gw = this.measure(gp, 12, 800) + 30;
    this.pill(cx - gw / 2, contentTop, gw, 26, gp, this.themeId === 'ivory' ? 'rgba(222,156,88,0.22)' : 'rgba(243,197,139,0.2)', p.accentDeep, null, 12, 800);
    this.txt(`${this.endScore} 分`, cx, contentTop + 76, 44, p.text, 900, 'center', true);
    this.txt(`15词总耗时 ${this.endSec.toFixed(1)}s · 精准率 ${this.endAcc}% · 手速 ${this.endKps} 键/秒`, cx, contentTop + 106, 12, p.sub, 600, 'center', true);

    const by = y + h - 62;
    const bw = (w - 20 - 10) / 2;
    this.panel(pad + 10, by, bw, 44, 14, p.btnBg, 'none');
    this.txt('再来一轮', pad + 10 + bw / 2, by + 27, 14, p.btnText, 800, 'center');
    this.addRegion('again', pad + 10, by, bw, 44);
    this.panel(pad + 10 + bw + 10, by, bw, 44, 14, p.isDark ? 'rgba(255,255,255,0.08)' : '#FCF8F0', p.border);
    this.txt('返回主页', pad + 10 + bw + 10 + bw / 2, by + 27, 14, p.text, 700, 'center');
    this.addRegion('home', pad + 10 + bw + 10, by, bw, 44);
  }
}
