export type KeyboardMode = '26' | '9';
export type HitKind = 'perfect' | 'near' | 'miss';

export interface WordItem {
  text: string;
  pinyin: string;
}

export interface TypedKey {
  pressed: string;
  target: string;
  kind: HitKind;
  dist: number;
}

export const CARD_ROUND_SIZE = 3;

export const CARD_WORDS: WordItem[] = [
  { text: '冰美式加浓', pinyin: 'bingmeishijianong' },
  { text: '山水有相逢', pinyin: 'shanshuiyouxiangfeng' },
  { text: '今天不想上班', pinyin: 'jintianbuxiangshangban' },
  { text: '晚风很温柔', pinyin: 'wanfenghenwenrou' },
  { text: '外卖到了', pinyin: 'waimaidaole' },
  { text: '盲打天花板', pinyin: 'mangdatianhuaban' },
  { text: '奶茶三分糖', pinyin: 'naichasanfentang' },
  { text: '一起看日落', pinyin: 'yiqikanriluo' },
  { text: '春风得意', pinyin: 'chunfengdeyi' },
  { text: '手速拉满了', pinyin: 'shousulamanle' },
  { text: '记得按时吃饭', pinyin: 'jideanshichifan' },
  { text: '代码一次过', pinyin: 'daimayiciguo' },
  { text: '烟火向星辰', pinyin: 'yanhuoxiangxingchen' },
  { text: '先干饭再说', pinyin: 'xianganfanzaishuo' },
  { text: '星辰大海', pinyin: 'xingchendahai' },
  { text: '手机没电了', pinyin: 'shoujimeidianle' },
  { text: '所愿皆成真', pinyin: 'suoyuanjiechengzhen' },
  { text: '键盘侠本侠', pinyin: 'jianpanxiabenxia' }
];

export const QWERTY_ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

export const T9_ROWS: string[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9']
];

const QWERTY_POS: Record<string, { x: number; y: number }> = {};
const rowOffsets = [0, 0.5, 1.5];
for (let r = 0; r < QWERTY_ROWS.length; r++) {
  for (let c = 0; c < QWERTY_ROWS[r].length; c++) {
    QWERTY_POS[QWERTY_ROWS[r][c]] = { x: c + rowOffsets[r], y: r };
  }
}

const T9_POS: Record<string, { x: number; y: number }> = {
  '1': { x: 0, y: 0 },
  '2': { x: 1, y: 0 },
  '3': { x: 2, y: 0 },
  '4': { x: 0, y: 1 },
  '5': { x: 1, y: 1 },
  '6': { x: 2, y: 1 },
  '7': { x: 0, y: 2 },
  '8': { x: 1, y: 2 },
  '9': { x: 2, y: 2 }
};

const CHAR_TO_T9: Record<string, string> = {
  a: '2', b: '2', c: '2',
  d: '3', e: '3', f: '3',
  g: '4', h: '4', i: '4',
  j: '5', k: '5', l: '5',
  m: '6', n: '6', o: '6',
  p: '7', q: '7', r: '7', s: '7',
  t: '8', u: '8', v: '8',
  w: '9', x: '9', y: '9', z: '9'
};

export function getTargetSequence(word: WordItem, mode: KeyboardMode): string {
  if (mode === '26') return word.pinyin;
  let out = '';
  for (let i = 0; i < word.pinyin.length; i++) {
    out += CHAR_TO_T9[word.pinyin[i]] || '2';
  }
  return out;
}

export function classifyKeyHit(mode: KeyboardMode, pressed: string, target: string): { kind: HitKind; dist: number } {
  if (pressed === target) return { kind: 'perfect', dist: 0 };
  if (mode === '9') {
    const a = T9_POS[pressed];
    const b = T9_POS[target];
    if (!a || !b) return { kind: 'miss', dist: 3 };
    const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    return { kind: d <= 1 ? 'near' : 'miss', dist: d };
  }
  const p1 = QWERTY_POS[pressed];
  const p2 = QWERTY_POS[target];
  if (!p1 || !p2) return { kind: 'miss', dist: 5 };
  const d = Math.sqrt((p1.x - p2.x) * (p1.x - p2.x) + (p1.y - p2.y) * (p1.y - p2.y));
  return { kind: d <= 1.28 ? 'near' : 'miss', dist: Number(d.toFixed(1)) };
}

export function shuffleCardDeck(): WordItem[] {
  const arr = CARD_WORDS.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

export function computeGrade(acc: number): string {
  if (acc >= 94) return 'S';
  if (acc >= 84) return 'A';
  if (acc >= 70) return 'B';
  return 'C';
}
