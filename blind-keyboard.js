import { DESIGN_W, drawFittedText } from './safe-layout.js?v=5';
import { KEY_SOUNDS } from './audio-bank.js?v=5';

export const ROUND_SIZE = 15;

export const THEMES = [
  {
    id: 'ivory',
    label: '象牙白',
    bgTop: '#F6F2EA',
    bgMid: '#EDE7DC',
    bgBot: '#E4DDD0',
    aura: 'rgba(218, 173, 102, 0.14)',
    cardBg: 'rgba(255, 253, 248, 0.92)',
    cardBorder: 'rgba(26, 33, 46, 0.09)',
    chassisBg: 'rgba(232, 226, 214, 0.94)',
    chassisBorder: 'rgba(26, 33, 46, 0.10)',
    keyTop: '#FFFFFF',
    keyBot: '#EFEAE0',
    keyBorder: 'rgba(26, 33, 46, 0.13)',
    keyHighlight: 'rgba(255, 255, 255, 0.90)',
    keyShadow: 'rgba(54, 46, 34, 0.16)',
    bsTop: '#F5D594',
    bsBot: '#DFB161',
    bsIcon: '#2B1F0A',
    homing: 'rgba(42, 52, 66, 0.58)',
    textPrimary: '#1A2230',
    textSecondary: '#5A6577',
    textMuted: '#8691A3',
    pillBg: 'rgba(26, 34, 48, 0.07)',
    pillActiveBg: '#222B3A',
    pillActiveBorder: '#222B3A',
    pillActiveText: '#FAF7F0',
    ctaTop: '#232D3F',
    ctaBot: '#161E2B',
    ctaText: '#FAF6EE',
    slotEmpty: 'rgba(26, 34, 48, 0.08)',
    slotBorder: 'rgba(26, 34, 48, 0.14)',
    slotActive: 'rgba(217, 149, 48, 0.18)',
    slotActiveBorder: '#C78322',
    perfect: '#16A34A',
    near: '#D97706',
    miss: '#DC2626',
    accent: '#C78322'
  },
  {
    id: 'violet',
    label: '星夜紫',
    bgTop: '#0E0A1D',
    bgMid: '#191132',
    bgBot: '#0B0817',
    aura: 'rgba(167, 139, 250, 0.22)',
    cardBg: 'rgba(28, 20, 52, 0.90)',
    cardBorder: 'rgba(196, 181, 253, 0.16)',
    chassisBg: 'rgba(16, 11, 32, 0.94)',
    chassisBorder: 'rgba(196, 181, 253, 0.14)',
    keyTop: '#524082',
    keyBot: '#332558',
    keyBorder: 'rgba(216, 198, 255, 0.22)',
    keyHighlight: 'rgba(233, 213, 255, 0.22)',
    keyShadow: 'rgba(5, 2, 16, 0.56)',
    bsTop: '#F8C4A4',
    bsBot: '#E28E6A',
    bsIcon: '#261009',
    homing: 'rgba(243, 232, 255, 0.88)',
    textPrimary: '#F8F5FF',
    textSecondary: '#B8ACD8',
    textMuted: '#887AB0',
    pillBg: 'rgba(196, 181, 253, 0.10)',
    pillActiveBg: 'rgba(167, 139, 250, 0.26)',
    pillActiveBorder: '#C4B5FD',
    pillActiveText: '#F5F0FF',
    ctaTop: '#F8C4A4',
    ctaBot: '#E28E6A',
    ctaText: '#230E08',
    slotEmpty: 'rgba(11, 7, 24, 0.72)',
    slotBorder: 'rgba(196, 181, 253, 0.18)',
    slotActive: 'rgba(248, 196, 164, 0.20)',
    slotActiveBorder: '#F8C4A4',
    perfect: '#34D399',
    near: '#FBBF24',
    miss: '#FB7185',
    accent: '#F8C4A4'
  },
  {
    id: 'glacier',
    label: '冰川蓝',
    bgTop: '#071525',
    bgMid: '#0D2239',
    bgBot: '#061120',
    aura: 'rgba(56, 189, 248, 0.18)',
    cardBg: 'rgba(13, 34, 56, 0.88)',
    cardBorder: 'rgba(125, 211, 252, 0.16)',
    chassisBg: 'rgba(8, 22, 38, 0.94)',
    chassisBorder: 'rgba(125, 211, 252, 0.14)',
    keyTop: '#2E547B',
    keyBot: '#1B3654',
    keyBorder: 'rgba(125, 211, 252, 0.24)',
    keyHighlight: 'rgba(186, 230, 253, 0.22)',
    keyShadow: 'rgba(2, 10, 22, 0.54)',
    bsTop: '#7EE8FA',
    bsBot: '#38BDF8',
    bsIcon: '#051A29',
    homing: 'rgba(186, 242, 255, 0.88)',
    textPrimary: '#F0F9FF',
    textSecondary: '#93C5FD',
    textMuted: '#60A5FA',
    pillBg: 'rgba(125, 211, 252, 0.10)',
    pillActiveBg: 'rgba(56, 189, 248, 0.24)',
    pillActiveBorder: '#67E8F9',
    pillActiveText: '#E0F2FE',
    ctaTop: '#67E8F9',
    ctaBot: '#22B8CF',
    ctaText: '#051A26',
    slotEmpty: 'rgba(5, 16, 30, 0.72)',
    slotBorder: 'rgba(125, 211, 252, 0.16)',
    slotActive: 'rgba(103, 232, 249, 0.20)',
    slotActiveBorder: '#67E8F9',
    perfect: '#34D399',
    near: '#FBBF24',
    miss: '#FB7185',
    accent: '#67E8F9'
  }
];

/* 4 curated preset word packs (15 words each, zero free-text entry) */
export const WORD_PACKS = [
  {
    id: 'heart',
    label: '心动瞬间',
    words: [
      { text: '想你了', pinyin: 'xiangnile' },
      { text: '晚安', pinyin: 'wanan' },
      { text: '好久不见', pinyin: 'haojiubujian' },
      { text: '别熬夜', pinyin: 'bieaoye' },
      { text: '见面吧', pinyin: 'jianmianba' },
      { text: '有点想你', pinyin: 'youdianxiangni' },
      { text: '早点休息', pinyin: 'zaodianxiuxi' },
      { text: '今天风很大', pinyin: 'jintianfenghenda' },
      { text: '去吃火锅', pinyin: 'quchihuoguo' },
      { text: '周末见', pinyin: 'zhoumojian' },
      { text: '等风也等你', pinyin: 'dengfengyedengni' },
      { text: '一起看海', pinyin: 'yiqikanhai' },
      { text: '慢点走', pinyin: 'mandianzou' },
      { text: '照顾好自己', pinyin: 'zhaoguhaoziji' },
      { text: '天天开心', pinyin: 'tiantiankaixin' }
    ]
  },
  {
    id: 'heal',
    label: '深夜治愈',
    words: [
      { text: '慢慢来', pinyin: 'manmanlai' },
      { text: '一切都会好', pinyin: 'yiqiedouhuihao' },
      { text: '我没事', pinyin: 'womeishi' },
      { text: '人间值得', pinyin: 'renjianzhide' },
      { text: '万事胜意', pinyin: 'wanshishengyi' },
      { text: '保持热爱', pinyin: 'baochireai' },
      { text: '顺遂无忧', pinyin: 'shunsuiwuyou' },
      { text: '平安喜乐', pinyin: 'pinganxile' },
      { text: '日落很美', pinyin: 'riluohenmei' },
      { text: '好好生活', pinyin: 'haohaoshenghuo' },
      { text: '别太累', pinyin: 'bietailei' },
      { text: '明天见', pinyin: 'mingtianjian' },
      { text: '晚风很甜', pinyin: 'wanfenghentian' },
      { text: '温柔以待', pinyin: 'wenrouyidai' },
      { text: '向阳而生', pinyin: 'xiangyangersheng' }
    ]
  },
  {
    id: 'daily',
    label: '日常热梗',
    words: [
      { text: '喝杯奶茶', pinyin: 'hebeinaicha' },
      { text: '马上到', pinyin: 'mashangdao' },
      { text: '收到收到', pinyin: 'shoudaoshoudao' },
      { text: '打工人', pinyin: 'dagongren' },
      { text: '笑死我了', pinyin: 'xiaosiwole' },
      { text: '真的假的', pinyin: 'zhendejiade' },
      { text: '再睡五分钟', pinyin: 'zaishuiwufenzhong' },
      { text: '吃点好的', pinyin: 'chidianhaode' },
      { text: '周末快乐', pinyin: 'zhoumokuaile' },
      { text: '摸鱼中', pinyin: 'moyuzhong' },
      { text: '下班啦', pinyin: 'xiabanla' },
      { text: '走起', pinyin: 'zouqi' },
      { text: '太难了', pinyin: 'tainanle' },
      { text: '没问题', pinyin: 'meiwenti' },
      { text: '稳稳的', pinyin: 'wenwende' }
    ]
  },
  {
    id: 'poem',
    label: '诗词雅韵',
    words: [
      { text: '清风徐来', pinyin: 'qingfengxulai' },
      { text: '山河无恙', pinyin: 'shanhewuyang' },
      { text: '岁岁平安', pinyin: 'suisuipingan' },
      { text: '花好月圆', pinyin: 'huahaoyueyuan' },
      { text: '春暖花开', pinyin: 'chunnuanhuakai' },
      { text: '云淡风轻', pinyin: 'yundanfengqing' },
      { text: '静水流深', pinyin: 'jingshuiliushen' },
      { text: '星河滚烫', pinyin: 'xingheguntang' },
      { text: '山水相逢', pinyin: 'shanshuixiangfeng' },
      { text: '浮生若梦', pinyin: 'fushengruomeng' },
      { text: '长乐未央', pinyin: 'changleweiyang' },
      { text: '锦瑟年华', pinyin: 'jinsenianhua' },
      { text: '如约而至', pinyin: 'ruyueerzhi' },
      { text: '来日方长', pinyin: 'lairifangchang' },
      { text: '满船星河', pinyin: 'manchuanxinghe' }
    ]
  }
];

/* 26-Key QWERTY definitions & physical staggered coordinates */
export const QWERTY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

const QWERTY_POS = {};
(function initQwertyPos() {
  /* Real iPhone iOS 26-key staggered offsets: Row 1 = 0, Row 2 = 0.5, Row 3 (Z..M) = 1.5 (Z under S, X under D, N under J) */
  var rowOffsets = [0, 0.5, 1.5];
  for (var r = 0; r < QWERTY_ROWS.length; r++) {
    for (var c = 0; c < QWERTY_ROWS[r].length; c++) {
      QWERTY_POS[QWERTY_ROWS[r][c]] = { x: c + rowOffsets[r], y: r };
    }
  }
})();

/* 9-Key T9 mapping & 3x3 grid coordinates */
export const T9_KEYS = [
  { id: '1', sub: '标点', col: 0, row: 0 },
  { id: '2', sub: 'ABC',  col: 1, row: 0 },
  { id: '3', sub: 'DEF',  col: 2, row: 0 },
  { id: '4', sub: 'GHI',  col: 0, row: 1 },
  { id: '5', sub: 'JKL',  col: 1, row: 1 },
  { id: '6', sub: 'MNO',  col: 2, row: 1 },
  { id: '7', sub: 'PQRS', col: 0, row: 2 },
  { id: '8', sub: 'TUV',  col: 1, row: 2 },
  { id: '9', sub: 'WXYZ', col: 2, row: 2 }
];

const CHAR_TO_T9 = {
  a: '2', b: '2', c: '2',
  d: '3', e: '3', f: '3',
  g: '4', h: '4', i: '4',
  j: '5', k: '5', l: '5',
  m: '6', n: '6', o: '6',
  p: '7', q: '7', r: '7', s: '7',
  t: '8', u: '8', v: '8',
  w: '9', x: '9', y: '9', z: '9'
};

const T9_POS = {};
for (var ti = 0; ti < T9_KEYS.length; ti++) {
  T9_POS[T9_KEYS[ti].id] = { x: T9_KEYS[ti].col, y: T9_KEYS[ti].row };
}

export function pinyinToT9(pinyin) {
  var out = '';
  for (var i = 0; i < pinyin.length; i++) {
    out += CHAR_TO_T9[pinyin[i]] || '2';
  }
  return out;
}

export function keyDistance(mode, pressedId, targetId) {
  if (pressedId === targetId) return 0;
  if (mode === '9') {
    var a = T9_POS[pressedId];
    var b = T9_POS[targetId];
    if (!a || !b) return 9;
    var dx = Math.abs(a.x - b.x);
    var dy = Math.abs(a.y - b.y);
    return Math.max(dx, dy); // Chebyshev: 1 = adjacent 8-neighbor, >=2 = far
  }
  var p1 = QWERTY_POS[pressedId];
  var p2 = QWERTY_POS[targetId];
  if (!p1 || !p2) return 9;
  var ex = p1.x - p2.x;
  var ey = p1.y - p2.y;
  return Math.sqrt(ex * ex + ey * ey); // <= 1.25 = adjacent neighbor key on staggered QWERTY
}

export function classifyKeyHit(mode, pressedId, targetId) {
  var d = keyDistance(mode, pressedId, targetId);
  if (d === 0) return { kind: 'perfect', dist: 0 };
  if (mode === '9') {
    return { kind: d <= 1 ? 'near' : 'miss', dist: d };
  }
  return { kind: d <= 1.28 ? 'near' : 'miss', dist: Number(d.toFixed(1)) };
}

function createKeyAnimMap() {
  var map = {};
  var allIds = 'qwertyuiopasdfghjklzxcvbnm123456789'.split('').concat(['backspace']);
  for (var i = 0; i < allIds.length; i++) {
    map[allIds[i]] = { press: 0, flash: 0, flashKind: 'perfect', ghost: 0 };
  }
  return map;
}

export const game = {
  mode: '26',         // '26' | '9'
  themeIndex: 1,      // Default: 石墨灰 (matches viral screenshot aesthetic!)
  soundIndex: 0,      // 0: 麻将音, 1: 青轴脆响, 2: 茶轴轻敲
  packIndex: 0,       // 0..3 word packs
  wordIndex: 0,       // 0..14 within current round
  typed: [],          // Array of { pressed, target, kind, dist }
  wordResults: [],    // Array of 'perfect' | 'near' | 'miss' for completed words in current round
  score: 0,
  combo: 0,
  maxCombo: 0,
  totalKeys: 0,
  perfectKeys: 0,
  nearKeys: 0,
  missKeys: 0,
  distSum: 0,
  roundComplete: false,
  newBest: false,
  wordTransitionTimer: 0,
  feedbackText: '',
  feedbackKind: 'idle',
  shakeTime: 0,
  time: 0,
  keyAnims: createKeyAnimMap(),
  ripples: [],
  particles: [],
  popups: []
};

export function getTheme() {
  return THEMES[game.themeIndex] || THEMES[1];
}

export function getPack() {
  return WORD_PACKS[game.packIndex] || WORD_PACKS[0];
}

export function getCurrentWord() {
  var pack = getPack();
  return pack.words[game.wordIndex % pack.words.length];
}

export function getTargetSequence() {
  var w = getCurrentWord();
  return game.mode === '9' ? pinyinToT9(w.pinyin) : w.pinyin;
}

export function setTheme(idx) {
  game.themeIndex = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
}

export function cycleSound(audio) {
  game.soundIndex = (game.soundIndex + 1) % KEY_SOUNDS.length;
  if (audio) audio.playKey(KEY_SOUNDS[game.soundIndex].id);
}

export function setSound(idx, audio) {
  game.soundIndex = ((idx % KEY_SOUNDS.length) + KEY_SOUNDS.length) % KEY_SOUNDS.length;
  if (audio) audio.playKey(KEY_SOUNDS[game.soundIndex].id);
}

export function toggleMode(audio) {
  game.mode = game.mode === '26' ? '9' : '26';
  game.typed = [];
  game.wordTransitionTimer = 0;
  game.feedbackText = game.mode === '9' ? '已切换至 9 键无字盲打 · 5 键为中央定位点' : '已切换至 26 键无字盲打 · F/J 为定位凸起';
  game.feedbackKind = 'idle';
  if (audio) audio.playKey(KEY_SOUNDS[game.soundIndex].id);
}

export function selectPack(idx) {
  game.packIndex = ((idx % WORD_PACKS.length) + WORD_PACKS.length) % WORD_PACKS.length;
  resetRound();
}

export function resetRound() {
  game.wordIndex = 0;
  game.typed = [];
  game.wordResults = [];
  game.score = 0;
  game.combo = 0;
  game.maxCombo = 0;
  game.totalKeys = 0;
  game.perfectKeys = 0;
  game.nearKeys = 0;
  game.missKeys = 0;
  game.distSum = 0;
  game.roundComplete = false;
  game.newBest = false;
  game.wordTransitionTimer = 0;
  game.feedbackText = '';
  game.feedbackKind = 'idle';
  game.shakeTime = 0;
}

export function skipWord(audio) {
  if (game.roundComplete) {
    resetRound();
    return;
  }
  game.typed = [];
  game.wordTransitionTimer = 0;
  game.wordIndex = (game.wordIndex + 1) % ROUND_SIZE;
  game.feedbackText = '已换词 · 继续盲打挑战';
  game.feedbackKind = 'idle';
  if (audio) audio.playKey(KEY_SOUNDS[game.soundIndex].id);
}

export function computeRoundStats() {
  var acc = game.totalKeys > 0 ? Math.round((game.perfectKeys / game.totalKeys) * 100) : 0;
  var avgDist = game.totalKeys > 0 ? (game.distSum / game.totalKeys).toFixed(1) : '0.0';
  var grade = 'B';
  var title = '灵魂乱按师';
  var quote = '对着无字键盘，连说“想你了”都按成了摩斯密码';
  if (acc >= 92) {
    grade = 'S+';
    title = '盲打之神';
    quote = '闭着眼睛，指尖也记得每一句想说的话';
  } else if (acc >= 78) {
    grade = 'S';
    title = '肌肉记忆大师';
    quote = '不用看字母，你的拇指早已背下整个键盘';
  } else if (acc >= 58) {
    grade = 'A';
    title = '输入法老司机';
    quote = '偶有手滑，但核心键位拿捏得死死的';
  }
  return {
    accuracy: acc,
    avgDist: avgDist,
    maxCombo: game.maxCombo,
    grade: grade,
    title: title,
    quote: quote
  };
}

function spawnFX(rect, color, big) {
  if (!rect) return;
  var cx = rect.x + rect.w / 2;
  var cy = rect.y + rect.h / 2;
  game.ripples.push({ x: cx, y: cy, r: 16, maxR: big ? 84 : 58, alpha: 0.72, color: color });
  var cnt = big ? 10 : 4;
  for (var i = 0; i < cnt; i++) {
    var ang = (Math.PI * 2 * i) / cnt + (Math.random() - 0.5) * 0.4;
    var spd = (big ? 115 : 65) + Math.random() * 65;
    game.particles.push({
      x: cx, y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 35,
      size: big ? 3.8 + Math.random() * 2.5 : 2.8 + Math.random() * 1.8,
      alpha: 1,
      life: 0.36 + Math.random() * 0.2,
      maxLife: 0.56,
      color: color
    });
  }
}

export function pressBackspace(rect, app) {
  if (game.roundComplete || game.wordTransitionTimer > 0) return;
  var anim = game.keyAnims.backspace;
  if (anim) { anim.press = 1; anim.flash = 0.65; anim.flashKind = 'near'; }
  if (app && app.audio) app.audio.playBackspace();
  if (game.typed.length > 0) {
    game.typed.pop();
    game.feedbackText = '已删去上一键 · 请重新盲按';
    game.feedbackKind = 'idle';
  }
}

export function pressKey(keyId, rect, app) {
  if (game.roundComplete) return;
  /* Zero-dropped-keystroke advance: if fast typist taps during brief word transition, immediately switch to next word and register the tap */
  if (game.wordTransitionTimer > 0) {
    game.wordTransitionTimer = 0;
    game.wordIndex = (game.wordIndex + 1) % ROUND_SIZE;
    game.typed = [];
  }
  var targetSeq = getTargetSequence();
  var idx = game.typed.length;
  if (idx >= targetSeq.length) return;

  var targetId = targetSeq[idx];
  var hit = classifyKeyHit(game.mode, keyId, targetId);
  var theme = getTheme();
  var soundId = KEY_SOUNDS[game.soundIndex].id;

  if (app && app.audio) {
    app.audio.playKey(soundId);
  }

  var anim = game.keyAnims[keyId];
  if (anim) {
    anim.press = 1;
    anim.flash = 1;
    anim.flashKind = hit.kind;
  }

  game.totalKeys += 1;
  game.distSum += hit.dist;

  var gained = 0;
  var fxColor = theme.perfect;
  if (hit.kind === 'perfect') {
    game.perfectKeys += 1;
    game.combo += 1;
    if (game.combo > game.maxCombo) game.maxCombo = game.combo;
    gained = 100 + Math.min(game.combo - 1, 10) * 10;
    game.score += gained;
    fxColor = theme.perfect;
    game.feedbackText = game.combo >= 3 ? '命中 · ' + game.combo + ' 连击!  +' + gained : '精准命中  +' + gained;
    if (app && typeof app.vibrate === 'function') app.vibrate();
  } else if (hit.kind === 'near') {
    game.nearKeys += 1;
    game.combo = 0;
    gained = 40;
    game.score += gained;
    fxColor = theme.near;
    game.feedbackText = '偏一键 · 就在相邻键位  +' + gained;
  } else {
    game.missKeys += 1;
    game.combo = 0;
    fxColor = theme.miss;
    game.shakeTime = 0.18;
    game.feedbackText = '偏远 · 可点右下角退格键重敲';
    if (game.keyAnims[targetId]) {
      game.keyAnims[targetId].ghost = 0.95;
    }
    if (app && app.audio) app.audio.playMiss();
  }

  game.feedbackKind = hit.kind;
  game.typed.push({ pressed: keyId, target: targetId, kind: hit.kind, dist: hit.dist });
  spawnFX(rect, fxColor, hit.kind === 'perfect');

  if (rect && gained > 0) {
    game.popups.push({
      x: rect.x + rect.w / 2,
      y: rect.y - 6,
      text: '+' + gained,
      color: fxColor,
      alpha: 1,
      vy: -64
    });
  }

  /* Word finished? */
  if (game.typed.length >= targetSeq.length) {
    var hasMiss = false;
    var hasNear = false;
    for (var i = 0; i < game.typed.length; i++) {
      if (game.typed[i].kind === 'miss') hasMiss = true;
      else if (game.typed[i].kind === 'near') hasNear = true;
    }
    var wKind = hasMiss ? 'miss' : hasNear ? 'near' : 'perfect';
    game.wordResults.push(wKind);
    if (wKind === 'perfect') {
      game.score += 150;
      game.feedbackText = '「' + getCurrentWord().text + '」全键命中!  +150';
      game.feedbackKind = 'perfect';
    } else {
      game.feedbackText = '「' + getCurrentWord().text + '」完成 · 即将进入下一词';
    }

    if (game.wordResults.length >= ROUND_SIZE) {
      game.roundComplete = true;
      var stats = computeRoundStats();
      if (app && app.store) {
        game.newBest = app.store.recordRound(game.mode, game.score, stats.accuracy);
      }
      if (app && app.audio) app.audio.playRoundClear();
    } else {
      game.wordTransitionTimer = 0.36;
      if (app && app.audio) app.audio.playWordClear();
    }
  }
}

export function updateGame(dt) {
  game.time += dt;
  if (game.shakeTime > 0) game.shakeTime = Math.max(0, game.shakeTime - dt);

  if (game.wordTransitionTimer > 0) {
    game.wordTransitionTimer -= dt;
    if (game.wordTransitionTimer <= 0) {
      game.wordTransitionTimer = 0;
      game.wordIndex = (game.wordIndex + 1) % ROUND_SIZE;
      game.typed = [];
    }
  }

  var keys = Object.keys(game.keyAnims);
  for (var i = 0; i < keys.length; i++) {
    var ka = game.keyAnims[keys[i]];
    if (ka.press > 0) ka.press = Math.max(0, ka.press - dt * 6.5);
    if (ka.flash > 0) ka.flash = Math.max(0, ka.flash - dt * 2.4);
    if (ka.ghost > 0) ka.ghost = Math.max(0, ka.ghost - dt * 1.5);
  }

  for (var r = game.ripples.length - 1; r >= 0; r--) {
    var rp = game.ripples[r];
    rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 8.5);
    rp.alpha -= dt * 2.1;
    if (rp.alpha <= 0.02) game.ripples.splice(r, 1);
  }

  for (var p = game.particles.length - 1; p >= 0; p--) {
    var pt = game.particles[p];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 220 * dt;
    pt.life -= dt;
    pt.alpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.life <= 0) game.particles.splice(p, 1);
  }

  for (var u = game.popups.length - 1; u >= 0; u--) {
    var pp = game.popups[u];
    pp.y += pp.vy * dt;
    pp.vy *= 0.93;
    pp.alpha -= dt * 1.45;
    if (pp.alpha <= 0.02) game.popups.splice(u, 1);
  }
}

/* ---------- Shared Studio Canvas 2D Renderers ---------- */

export function fillRoundRect(ctx, x, y, w, h, r) {
  var rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function hitTest(rect, p) {
  if (!rect || !p) return false;
  return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

export function drawFullBleedBackground(ctx, cw, ch) {
  var theme = getTheme();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  var grad = ctx.createLinearGradient(0, 0, 0, ch);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(0.5, theme.bgMid);
  grad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  var rg = ctx.createRadialGradient(cw * 0.5, ch * 0.32, 10, cw * 0.5, ch * 0.32, Math.max(cw, ch) * 0.45);
  rg.addColorStop(0, theme.aura);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();
}

export function drawProgressDashes(ctx, x, y, w) {
  var theme = getTheme();
  var gap = 6;
  var segW = (w - gap * (ROUND_SIZE - 1)) / ROUND_SIZE;
  for (var i = 0; i < ROUND_SIZE; i++) {
    var sx = x + i * (segW + gap);
    fillRoundRect(ctx, sx, y, segW, 7, 3.5);
    var res = game.wordResults[i];
    if (res) {
      ctx.fillStyle = res === 'perfect' ? theme.perfect : res === 'near' ? theme.near : theme.miss;
    } else if (!game.roundComplete && i === game.wordResults.length) {
      ctx.fillStyle = theme.accent;
    } else {
      ctx.fillStyle = theme.slotBorder;
    }
    ctx.fill();
  }
}

export function drawWordPromptAndSlots(ctx, cx, topY, cardW, font, compact) {
  var theme = getTheme();
  var word = getCurrentWord();
  var seq = getTargetSequence();
  var n = seq.length;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /* Big Chinese emotional prompt word */
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, word.text, cx, topY + (compact ? 28 : 34), cardW - 40, compact ? 48 : 56, 34, font, '800');

  /* Pinyin / T9 recessed tactile slots (wrap cleanly to 2 rows if > 11 chars) */
  var maxCols = n > 11 ? Math.ceil(n / 2) : n;
  var rows = n > maxCols ? [maxCols, n - maxCols] : [n];
  var slotGap = 8;
  var maxRowW = cardW - 40;
  var slotSize = Math.min(compact ? 48 : 54, Math.floor((maxRowW - slotGap * (maxCols - 1)) / maxCols));
  var slotH = rows.length === 1 ? Math.min(compact ? 50 : 58, slotSize + 4) : (compact ? 38 : 44);
  var baseSlotY = rows.length === 1 ? topY + (compact ? 70 : 84) : topY + (compact ? 62 : 72);

  var idx = 0;
  for (var r = 0; r < rows.length; r++) {
    var count = rows[r];
    var rw = count * slotSize + (count - 1) * slotGap;
    var sx0 = cx - rw / 2;
    var sy = baseSlotY + r * (slotH + 6);
    for (var c = 0; c < count; c++) {
      var sx = sx0 + c * (slotSize + slotGap);
      var typedItem = game.typed[idx];
      var isCur = !game.roundComplete && idx === game.typed.length;

      fillRoundRect(ctx, sx, sy, slotSize, slotH, 10);
      if (typedItem) {
        ctx.fillStyle = typedItem.kind === 'perfect' ? theme.perfect
          : typedItem.kind === 'near' ? theme.near : theme.miss;
        ctx.globalAlpha = 0.24;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = typedItem.kind === 'perfect' ? theme.perfect
          : typedItem.kind === 'near' ? theme.near : theme.miss;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = typedItem.kind === 'perfect' ? theme.perfect
          : typedItem.kind === 'near' ? theme.near : theme.miss;
        ctx.font = '800 ' + Math.max(17, Math.floor(slotH * 0.48)) + 'px ' + font;
        ctx.fillText(typedItem.pressed.toUpperCase(), sx + slotSize / 2, sy + slotH / 2 + 1);
      } else {
        ctx.fillStyle = isCur ? theme.slotActive : theme.slotEmpty;
        ctx.fill();
        ctx.strokeStyle = isCur ? theme.slotActiveBorder : theme.slotBorder;
        ctx.lineWidth = isCur ? 2 : 1.2;
        ctx.stroke();
      }
      idx++;
    }
  }

  /* Pinyin / 9-key counter + live feedback */
  var infoY = rows.length === 1 ? baseSlotY + slotH + (compact ? 22 : 28) : baseSlotY + slotH * 2 + 6 + (compact ? 18 : 22);
  var modeText = (game.mode === '9' ? '九键 ' : '全拼 ') + n + ' 键位 · ' + game.typed.length + '/' + n;
  var subText = game.feedbackText ? (modeText + '   |   ' + game.feedbackText) : modeText;
  var fbCol = theme.textSecondary;
  if (game.feedbackText) {
    if (game.feedbackKind === 'perfect') fbCol = theme.perfect;
    else if (game.feedbackKind === 'near') fbCol = theme.near;
    else if (game.feedbackKind === 'miss') fbCol = theme.miss;
  }
  ctx.fillStyle = fbCol;
  drawFittedText(ctx, subText, cx, infoY, cardW - 34, compact ? 21 : 23, 16, font, '600');
}

/* Strictly aspect-locked proportional real iPhone 26-key & 9-key keyboard layout.
   Scales uniformly with chassisW (and optional maxChassisH) — never stretches keys! */
export function buildKeyboardLayout(cx, topY, maxChassisW, maxChassisH) {
  var legendH = 44;
  var padX = 10;
  var padTop = 14;
  var chassisW = maxChassisW;

  if (game.mode === '9') {
    /* Real iPhone 9-key proportions:
       Left decorative symbol rail (0.62*kW) + 3 grid keys (3*kW) + Right backspace (0.72*kW) + 4 gaps (4*0.10*kW)
       Total inner units = 0.62 + 3 + 0.72 + 0.40 = 4.74 * kW
       Real iOS 9-key cap aspect ratio: kH = kW * 0.58, rowGap = kW * 0.11 */
    var unitsW9 = 4.74;
    var unitsH9 = 3 * 0.58 + 2 * 0.11; // 1.96 * kW
    var kW9 = (chassisW - padX * 2) / unitsW9;
    if (maxChassisH && (padTop + kW9 * unitsH9 + legendH) > maxChassisH) {
      kW9 = Math.max(84, (maxChassisH - padTop - legendH) / unitsH9);
      chassisW = Math.round(kW9 * unitsW9 + padX * 2);
    }
    var kH9 = Math.round(kW9 * 0.58);
    var gapX9 = Math.round(kW9 * 0.10);
    var gapY9 = Math.round(kW9 * 0.11);
    var railW = Math.round(kW9 * 0.62);
    var bsW9 = Math.round(kW9 * 0.72);
    var kWi9 = Math.round(kW9);
    var totalInner9 = railW + gapX9 + kWi9 * 3 + gapX9 * 2 + gapX9 + bsW9;
    var startX9 = Math.round(cx - totalInner9 / 2);
    var gridStartX = startX9 + railW + gapX9;
    var gridH9 = kH9 * 3 + gapY9 * 2;

    var keys9 = [];
    for (var i = 0; i < T9_KEYS.length; i++) {
      var tk = T9_KEYS[i];
      keys9.push({
        id: tk.id,
        homing: tk.id === '5',
        x: gridStartX + tk.col * (kWi9 + gapX9),
        y: topY + padTop + tk.row * (kH9 + gapY9),
        w: kWi9,
        h: kH9
      });
    }
    var railRect = {
      x: startX9,
      y: topY + padTop,
      w: railW,
      h: gridH9,
      kind: 'rail'
    };
    var bsRect9 = {
      id: 'backspace',
      x: gridStartX + kWi9 * 3 + gapX9 * 2 + gapX9,
      y: topY + padTop,
      w: bsW9,
      h: gridH9
    };
    var totalH9 = padTop + gridH9 + legendH;
    return {
      chassis: { x: Math.round(cx - chassisW / 2), y: topY, w: chassisW, h: totalH9 },
      keys: keys9,
      decorKeys: [railRect],
      backspace: bsRect9
    };
  }

  /* Real iPhone 26-key QWERTY proportions:
     Row 0 (10 keys): 10*u + 9*(0.17*u) = 11.53*u
     Real iOS keycap aspect ratio: kH = 1.28 * u (33pt : 42pt), rowGap = 0.28 * u */
  var gapRatioX = 0.17;
  var keyRatioH = 1.28;
  var gapRatioY = 0.28;
  var unitsW26 = 10 + 9 * gapRatioX;          // 11.53
  var unitsH26 = 3 * keyRatioH + 2 * gapRatioY; // 4.40

  var u = (chassisW - padX * 2) / unitsW26;
  if (maxChassisH && (padTop + u * unitsH26 + legendH) > maxChassisH) {
    u = Math.max(40, (maxChassisH - padTop - legendH) / unitsH26);
    chassisW = Math.round(u * unitsW26 + padX * 2);
  }

  var qW = Math.floor(u);
  var qGapX = Math.max(4, Math.round(u * gapRatioX));
  var qH = Math.round(u * keyRatioH);
  var qGapY = Math.max(8, Math.round(u * gapRatioY));
  var stepX = qW + qGapX;

  var row0W = qW * 10 + qGapX * 9;
  var row0X = Math.round(cx - row0W / 2);
  var row0Right = row0X + row0W;

  var keys26 = [];
  /* Row 0: Q..P (10 keys) */
  for (var c0 = 0; c0 < 10; c0++) {
    keys26.push({
      id: QWERTY_ROWS[0][c0],
      homing: false,
      x: row0X + c0 * stepX,
      y: topY + padTop,
      w: qW,
      h: qH
    });
  }

  /* Row 1: A..L (9 keys, exact 0.5-key stagger centered) */
  var row1W = qW * 9 + qGapX * 8;
  var row1X = Math.round(cx - row1W / 2);
  var row1Y = topY + padTop + qH + qGapY;
  for (var c1 = 0; c1 < 9; c1++) {
    var id1 = QWERTY_ROWS[1][c1];
    keys26.push({
      id: id1,
      homing: id1 === 'f' || id1 === 'j',
      x: row1X + c1 * stepX,
      y: row1Y,
      w: qW,
      h: qH
    });
  }

  /* Row 2: Z..M (7 keys, exact real iOS alignment: centered directly under S..K!) */
  var row2W = qW * 7 + qGapX * 6;
  var row2X = Math.round(cx - row2W / 2);
  var row2Y = topY + padTop + (qH + qGapY) * 2;
  for (var c2 = 0; c2 < 7; c2++) {
    keys26.push({
      id: QWERTY_ROWS[2][c2],
      homing: false,
      x: row2X + c2 * stepX,
      y: row2Y,
      w: qW,
      h: qH
    });
  }

  /* Left Shift visual landmark (exact real iPhone symmetry) & Right Backspace key */
  var sideGap = Math.max(8, Math.round(qGapX * 1.35));
  var shiftRect = {
    x: row0X,
    y: row2Y,
    w: Math.max(qW, row2X - sideGap - row0X),
    h: qH,
    kind: 'shift'
  };
  var bsX = row2X + row2W + sideGap;
  var bsRect26 = {
    id: 'backspace',
    x: bsX,
    y: row2Y,
    w: Math.max(qW, row0Right - bsX),
    h: qH
  };

  var totalH26 = padTop + qH * 3 + qGapY * 2 + legendH;
  return {
    chassis: { x: Math.round(cx - chassisW / 2), y: topY, w: chassisW, h: totalH26 },
    keys: keys26,
    decorKeys: [shiftRect],
    backspace: bsRect26
  };
}

function drawBackspaceIcon(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  var w = size * 1.15;
  var h = size * 0.72;
  var left = cx - w / 2;
  var right = cx + w / 2;
  var top = cy - h / 2;
  var bot = cy + h / 2;
  var tip = left + h * 0.45;
  ctx.beginPath();
  ctx.moveTo(left, cy);
  ctx.lineTo(tip, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right, bot);
  ctx.lineTo(tip, bot);
  ctx.closePath();
  ctx.stroke();

  var xCx = (tip + right) / 2;
  var xr = h * 0.22;
  ctx.beginPath();
  ctx.moveTo(xCx - xr, cy - xr);
  ctx.lineTo(xCx + xr, cy + xr);
  ctx.moveTo(xCx + xr, cy - xr);
  ctx.lineTo(xCx - xr, cy + xr);
  ctx.stroke();
  ctx.restore();
}

export function drawKeyboard(ctx, layout, font) {
  var theme = getTheme();
  var ch = layout.chassis;
  var shakeX = game.shakeTime > 0 ? Math.sin(game.shakeTime * 55) * 6 * (game.shakeTime / 0.18) : 0;

  ctx.save();
  ctx.translate(shakeX, 0);

  /* Keyboard outer tray */
  fillRoundRect(ctx, ch.x, ch.y, ch.w, ch.h, 24);
  ctx.fillStyle = theme.chassisBg;
  ctx.fill();
  ctx.strokeStyle = theme.chassisBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  /* Blank keys */
  for (var i = 0; i < layout.keys.length; i++) {
    var k = layout.keys[i];
    var ka = game.keyAnims[k.id] || { press: 0, flash: 0, flashKind: 'perfect', ghost: 0 };
    var pressY = ka.press * 4.5;
    var kx = k.x;
    var ky = k.y + pressY;
    var kw = k.w;
    var kh = k.h - pressY * 0.35;
    var rad = game.mode === '9' ? 16 : 12;

    /* Shadow */
    fillRoundRect(ctx, kx, k.y + 5, kw, k.h - 2, rad);
    ctx.fillStyle = theme.keyShadow;
    ctx.fill();

    /* Body gradient */
    fillRoundRect(ctx, kx, ky, kw, kh, rad);
    var kg = ctx.createLinearGradient(kx, ky, kx, ky + kh);
    kg.addColorStop(0, theme.keyTop);
    kg.addColorStop(1, theme.keyBot);
    ctx.fillStyle = kg;
    ctx.fill();

    /* Press feedback color overlay */
    if (ka.flash > 0.02) {
      var fCol = ka.flashKind === 'perfect' ? theme.perfect
        : ka.flashKind === 'near' ? theme.near : theme.miss;
      ctx.save();
      ctx.globalAlpha = ka.flash * 0.68;
      fillRoundRect(ctx, kx, ky, kw, kh, rad);
      ctx.fillStyle = fCol;
      ctx.fill();
      ctx.restore();
    }

    /* Subtle top edge sheen */
    fillRoundRect(ctx, kx + 1.5, ky + 1.5, kw - 3, kh * 0.32, Math.max(6, rad - 2));
    ctx.fillStyle = theme.keyHighlight;
    ctx.globalAlpha = theme.id === 'ivory' ? 0.55 : 0.16;
    ctx.fill();
    ctx.globalAlpha = 1;

    /* Border or ghost cue */
    fillRoundRect(ctx, kx, ky, kw, kh, rad);
    if (ka.ghost > 0.05) {
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = Math.min(1, ka.ghost);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = theme.keyBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    /* Tactile homing bar ONLY on F/J (26-key) or 5 (9-key) */
    if (k.homing) {
      var hw = game.mode === '9' ? 28 : 16;
      fillRoundRect(ctx, kx + kw / 2 - hw / 2, ky + kh / 2 - 2, hw, 4, 2);
      ctx.fillStyle = theme.homing;
      ctx.fill();
    }
  }

  /* Subtle decorative landmark keys (Shift cap on 26-key, left symbol rail on 9-key) for exact real-iPhone alignment */
  if (layout.decorKeys) {
    for (var d = 0; d < layout.decorKeys.length; d++) {
      var dk = layout.decorKeys[d];
      var dRad = dk.kind === 'rail' ? 16 : 11;
      fillRoundRect(ctx, dk.x, dk.y, dk.w, dk.h, dRad);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();
      ctx.strokeStyle = theme.chassisBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      /* Subtle minimal icon on Shift or rail */
      ctx.save();
      ctx.strokeStyle = theme.textMuted;
      ctx.fillStyle = theme.textMuted;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      var dcx = dk.x + dk.w / 2;
      var dcy = dk.y + dk.h / 2;
      if (dk.kind === 'shift') {
        ctx.beginPath();
        ctx.moveTo(dcx, dcy - 10);
        ctx.lineTo(dcx + 10, dcy + 1);
        ctx.lineTo(dcx + 4, dcy + 1);
        ctx.lineTo(dcx + 4, dcy + 10);
        ctx.lineTo(dcx - 4, dcy + 10);
        ctx.lineTo(dcx - 4, dcy + 1);
        ctx.lineTo(dcx - 10, dcy + 1);
        ctx.closePath();
        ctx.stroke();
      } else if (dk.kind === 'rail') {
        for (var dot = -1; dot <= 1; dot++) {
          ctx.beginPath();
          ctx.arc(dcx, dcy + dot * 26, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  /* Champagne-gold Backspace key */
  if (layout.backspace) {
    var b = layout.backspace;
    var ba = game.keyAnims.backspace || { press: 0 };
    var bPy = ba.press * 4.5;
    var bRad = game.mode === '9' ? 18 : 14;
    fillRoundRect(ctx, b.x, b.y + 5, b.w, b.h - 2, bRad);
    ctx.fillStyle = theme.keyShadow;
    ctx.fill();
    fillRoundRect(ctx, b.x, b.y + bPy, b.w, b.h - bPy * 0.35, bRad);
    var bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    bg.addColorStop(0, theme.bsTop);
    bg.addColorStop(1, theme.bsBot);
    ctx.fillStyle = bg;
    ctx.fill();
    drawBackspaceIcon(ctx, b.x + b.w / 2, b.y + bPy + b.h / 2, 30, theme.bsIcon);
  }

  /* Legend row at chassis bottom */
  var legY = ch.y + ch.h - 20;
  var homingTip = game.mode === '9' ? '5 键中央定位凸起' : 'F/J 定位凸起';
  var items = [
    { color: theme.perfect, label: '命中' },
    { color: theme.near, label: '偏一键' },
    { color: theme.miss, label: '偏远' },
    { color: null, label: homingTip }
  ];
  ctx.font = '500 21px ' + font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  var widths = [];
  var sumW = 0;
  for (var m = 0; m < items.length; m++) {
    var tw = ctx.measureText(items[m].label).width + (items[m].color ? 18 : 0);
    widths.push(tw);
    sumW += tw;
  }
  var legGap = Math.max(16, (ch.w - 44 - sumW) / (items.length - 1));
  var curX = ch.x + 22;
  for (var j = 0; j < items.length; j++) {
    var it = items[j];
    if (it.color) {
      fillRoundRect(ctx, curX, legY - 6, 12, 12, 3.5);
      ctx.fillStyle = it.color;
      ctx.fill();
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText(it.label, curX + 18, legY);
    } else {
      ctx.fillStyle = theme.textSecondary;
      ctx.fillText(it.label, curX, legY);
    }
    curX += widths[j] + legGap;
  }

  ctx.restore();
}

export function drawPillButton(ctx, rect, label, opts, font) {
  var theme = getTheme();
  var active = opts && opts.active;
  var primary = opts && opts.primary;
  var radius = (opts && opts.radius) || 20;
  var textSize = (opts && opts.fontSize) || 26;

  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  if (primary) {
    var g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    g.addColorStop(0, theme.ctaTop);
    g.addColorStop(1, theme.ctaBot);
    ctx.fillStyle = g;
    ctx.fill();
  } else if (active) {
    ctx.fillStyle = theme.pillActiveBg;
    ctx.fill();
    ctx.strokeStyle = theme.pillActiveBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = primary ? theme.ctaText : active ? theme.pillActiveText : theme.textPrimary;
  drawFittedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, rect.w - 20, textSize, 18, font, primary || active ? '700' : '600');
}

export function drawEffects(ctx, font) {
  for (var r = 0; r < game.ripples.length; r++) {
    var rp = game.ripples[r];
    ctx.save();
    ctx.globalAlpha = Math.max(0, rp.alpha);
    ctx.strokeStyle = rp.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (var p = 0; p < game.particles.length; p++) {
    var pt = game.particles[p];
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (var u = 0; u < game.popups.length; u++) {
    var pp = game.popups[u];
    ctx.save();
    ctx.globalAlpha = Math.max(0, pp.alpha);
    ctx.font = '800 30px ' + font;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillText(pp.text, pp.x, pp.y + 2);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, pp.x, pp.y);
    ctx.restore();
  }
}

export function drawCompletionCard(ctx, cx, y, width, font, buttonsOut, maxH) {
  var theme = getTheme();
  var stats = computeRoundStats();
  var cardH = Math.min(maxH || 352, 352);
  var compact = cardH < 320;
  var x = cx - width / 2;

  fillRoundRect(ctx, x, y, width, cardH, 24);
  ctx.fillStyle = theme.id === 'ivory' ? 'rgba(255, 253, 248, 0.98)' : 'rgba(15, 23, 36, 0.97)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  var badgeW = 90, badgeH = compact ? 42 : 48;
  fillRoundRect(ctx, cx - badgeW / 2, y + (compact ? 14 : 20), badgeW, badgeH, 14);
  var bg = ctx.createLinearGradient(cx, y + 14, cx, y + 64);
  bg.addColorStop(0, theme.ctaTop);
  bg.addColorStop(1, theme.ctaBot);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = theme.ctaText;
  ctx.font = '800 ' + (compact ? 28 : 32) + 'px ' + font;
  ctx.fillText(stats.grade, cx, y + (compact ? 36 : 45));

  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, (game.mode === '9' ? '9键' : '26键') + ' · ' + stats.title + (game.newBest ? ' · 新纪录!' : ''), cx, y + (compact ? 76 : 92), width - 36, compact ? 26 : 30, 20, font, '700');
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, stats.quote, cx, y + (compact ? 106 : 126), width - 36, compact ? 20 : 22, 16, font, '500');

  var tileGap = 12;
  var tileW = Math.floor((width - 44 - tileGap * 2) / 3);
  var tileY = y + (compact ? 128 : 152);
  var tileH = compact ? 74 : 84;
  var metrics = [
    { val: stats.accuracy + '%', lbl: '精准命中率', col: theme.perfect },
    { val: stats.avgDist + ' 键', lbl: '平均偏移', col: theme.near },
    { val: stats.maxCombo + ' 连击', lbl: '最高连击', col: theme.accent }
  ];
  var tStart = cx - (tileW * 3 + tileGap * 2) / 2;
  for (var i = 0; i < 3; i++) {
    var tx = tStart + i * (tileW + tileGap);
    fillRoundRect(ctx, tx, tileY, tileW, tileH, 14);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = metrics[i].col;
    drawFittedText(ctx, metrics[i].val, tx + tileW / 2, tileY + Math.round(tileH * 0.36), tileW - 12, compact ? 25 : 28, 18, font, '800');
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(ctx, metrics[i].lbl, tx + tileW / 2, tileY + Math.round(tileH * 0.74), tileW - 10, compact ? 18 : 20, 15, font, '500');
  }

  var btnH = compact ? 72 : 84;
  var btnY = y + cardH - btnH - (compact ? 14 : 18);
  var btnGap = 14;
  var btnW = Math.floor((width - 44 - btnGap) / 2);
  var replayRect = { x: x + 22, y: btnY, w: btnW, h: btnH };
  var switchRect = { x: x + 22 + btnW + btnGap, y: btnY, w: btnW, h: btnH };
  drawPillButton(ctx, replayRect, '再来一轮', { radius: 18, fontSize: compact ? 23 : 25 }, font);
  drawPillButton(ctx, switchRect, game.mode === '26' ? '挑战 9 键 →' : '挑战 26 键 →', { primary: true, radius: 18, fontSize: compact ? 23 : 25 }, font);

  if (buttonsOut) {
    buttonsOut.replayRect = replayRect;
    buttonsOut.switchRect = switchRect;
  }
}
