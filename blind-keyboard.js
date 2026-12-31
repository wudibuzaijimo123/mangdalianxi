import { DESIGN_W, drawFittedText } from './safe-layout.js?v=13';
import { KEY_SOUNDS } from './audio-bank.js?v=13';
import { computePkScore } from './pk-manager.js?v=13';

export const ROUND_SIZE = 15;

export const THEMES = [
  {
    id: 'ivory',
    label: '象牙白',
    bgTop: '#F6F2EA',
    bgMid: '#EDE7DC',
    bgBot: '#E4DDD0',
    aura: 'rgba(218, 173, 102, 0.14)',
    cardBg: 'rgba(255, 253, 248, 0.84)',
    cardBorder: 'rgba(26, 33, 46, 0.14)',
    chassisBg: 'rgba(232, 226, 214, 0.90)',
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
    textSecondary: '#475266',
    textMuted: '#687386',
    pillBg: 'rgba(242, 236, 224, 0.86)',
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
    cardBg: 'rgba(20, 14, 40, 0.82)',
    cardBorder: 'rgba(196, 181, 253, 0.24)',
    chassisBg: 'rgba(14, 9, 30, 0.88)',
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
    cardBg: 'rgba(9, 25, 44, 0.82)',
    cardBorder: 'rgba(125, 211, 252, 0.24)',
    chassisBg: 'rgba(7, 20, 36, 0.88)',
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

/* 120 brand-new curated words (pure standard a-z pinyin, zero ü/v ambiguity).
   Pack 0 = 随机混抽 (draws a fresh random 15-word deck from ALL 120 words every round!) */
const POOL_DAILY = [
  { text: '冰美式加浓', pinyin: 'bingmeishijianong' },
  { text: '今天不想上班', pinyin: 'jintianbuxiangshangban' },
  { text: '外卖到了', pinyin: 'waimaidaole' },
  { text: '马上出门', pinyin: 'mashangchumen' },
  { text: '已经在路上', pinyin: 'yijingzailushang' },
  { text: '手机没电了', pinyin: 'shoujimeidianle' },
  { text: '奶茶三分糖', pinyin: 'naichasanfentang' },
  { text: '今晚吃烧烤', pinyin: 'jinwanchishaokao' },
  { text: '周末过太快', pinyin: 'zhoumoguotaikuai' },
  { text: '怎么又周一', pinyin: 'zenmeyouzhouyi' },
  { text: '明天一定早起', pinyin: 'mingtianyidingzaoqi' },
  { text: '放假倒计时', pinyin: 'fangjiadaojishi' },
  { text: '下班吃什么', pinyin: 'xiabanchishenme' },
  { text: '先干饭再说', pinyin: 'xianganfanzaishuo' },
  { text: '钱包空空的', pinyin: 'qianbaokongkongde' },
  { text: '太离谱了吧', pinyin: 'tailipuleba' },
  { text: '让我静一静', pinyin: 'rangwojingyijing' },
  { text: '笑不活了', pinyin: 'xiaobuhuole' },
  { text: '其实刚起床', pinyin: 'qishigangqichuang' },
  { text: '根本停不下来', pinyin: 'genbentingbuxialai' },
  { text: '盲打天花板', pinyin: 'mangdatianhuaban' },
  { text: '这手速绝了', pinyin: 'zheshousujuele' },
  { text: '收到马上办', pinyin: 'shoudaomashangban' },
  { text: '好想出去玩', pinyin: 'haoxiangchuquwan' },
  { text: '再摸一会儿鱼', pinyin: 'zaimoyihueryu' },
  { text: '来顿小龙虾', pinyin: 'laidunxiaolongxia' },
  { text: '空调开太低', pinyin: 'kongtiaokaitaidi' },
  { text: '快递已签收', pinyin: 'kuaidiyiqianshou' },
  { text: '耳机忘带了', pinyin: 'erjiwangdaile' },
  { text: '今天运气不错', pinyin: 'jintianyunqibucuo' }
];

const POOL_MOOD = [
  { text: '晚风很温柔', pinyin: 'wanfenghenwenrou' },
  { text: '你在干嘛呢', pinyin: 'nizaiganmane' },
  { text: '记得按时吃饭', pinyin: 'jideanshichifan' },
  { text: '什么时候见面', pinyin: 'shenmeshihoujianmian' },
  { text: '一起看日落', pinyin: 'yiqikanriluo' },
  { text: '路过你的城市', pinyin: 'luguonidechengshi' },
  { text: '听见下雨声', pinyin: 'tingjianxiayusheng' },
  { text: '今晚月色真美', pinyin: 'jinwanyuesezenmei'.replace('zen', 'zhen') },
  { text: '给你留了灯', pinyin: 'geiniliuledeng' },
  { text: '睡不着在发呆', pinyin: 'shuibuzhaozaifadai' },
  { text: '顺路买束花', pinyin: 'shunlumaishuhua' },
  { text: '你笑起来真好', pinyin: 'nixiaoqilaizhenhao' },
  { text: '别让我等太久', pinyin: 'bierangwodengtaijiu' },
  { text: '风吹过夏天', pinyin: 'fengchuiguoxiatian' },
  { text: '回头见呀', pinyin: 'huitoujianya' },
  { text: '想和你聊聊天', pinyin: 'xiangheniliaoliaotian' },
  { text: '梦里见吧', pinyin: 'menglijianba' },
  { text: '见字如面', pinyin: 'jianzirumian' },
  { text: '偷偷开心一下', pinyin: 'toutoukaixinyixia' },
  { text: '好想抱抱你', pinyin: 'haoxiangbaobaoni' },
  { text: '下班了没呀', pinyin: 'xiabanlemaiya'.replace('maiya', 'meiya') },
  { text: '雨停了再走', pinyin: 'yutinglezaizou' },
  { text: '海风吹过来', pinyin: 'haifengchuiguolai' },
  { text: '记得带伞哦', pinyin: 'jidedaisano' },
  { text: '别忘了微笑', pinyin: 'biewangleweixiao' },
  { text: '早睡早起呀', pinyin: 'zaoshuizaoqiya' },
  { text: '一起去散步', pinyin: 'yiqiqusanbu' },
  { text: '陪你看星星', pinyin: 'peinikanxingxing' },
  { text: '今天辛苦啦', pinyin: 'jintianxinkula' },
  { text: '一直都在呢', pinyin: 'yizhidouzaine' }
];

const POOL_POEM = [
  { text: '烟火向星辰', pinyin: 'yanhuoxiangxingchen' },
  { text: '所愿皆成真', pinyin: 'suoyuanjiechengzhen' },
  { text: '山高水长', pinyin: 'shangaoshuichang' },
  { text: '日落归山海', pinyin: 'riluoguishanhai' },
  { text: '山海皆可平', pinyin: 'shanhaijiekeping' },
  { text: '灯火可亲', pinyin: 'denghuokeqin' },
  { text: '浮生半日闲', pinyin: 'fushengbanrixian' },
  { text: '春风得意', pinyin: 'chunfengdeyi' },
  { text: '海阔天空', pinyin: 'haikuotiankong' },
  { text: '明月清风', pinyin: 'mingyueqingfeng' },
  { text: '心向往之', pinyin: 'xinxiangwangzhi' },
  { text: '未来可期', pinyin: 'weilaikeqi' },
  { text: '温柔且坚定', pinyin: 'wenrouqiejianding' },
  { text: '步履不停', pinyin: 'bulvbuiting'.replace('lvbu', 'lubu').replace('buiting', 'buting') },
  { text: '清风徐来', pinyin: 'qingfengxulai' },
  { text: '静水流深', pinyin: 'jingshuiliushen' },
  { text: '来日方长', pinyin: 'lairifangchang' },
  { text: '如约而至', pinyin: 'ruyueerzhi' },
  { text: '云淡风轻', pinyin: 'yundanfengqing' },
  { text: '山水有相逢', pinyin: 'shanshuiyouxiangfeng' },
  { text: '星辰大海', pinyin: 'xingchendahai' },
  { text: '繁花似锦', pinyin: 'fanhuasijin' },
  { text: '清欢渡日', pinyin: 'qinghuanduri' },
  { text: '岁岁安澜', pinyin: 'suisuianlan' },
  { text: '万物可爱', pinyin: 'wanwukeai' },
  { text: '人间烟火气', pinyin: 'renjianyanhuoqi' },
  { text: '清茶半盏', pinyin: 'qingchabanzhan' },
  { text: '落霞与孤鹜', pinyin: 'luoxiayuguwu' },
  { text: '秋水共长天', pinyin: 'qiushuigongchangtian' },
  { text: '满眼皆星河', pinyin: 'manyanjiexinghe' }
];

const POOL_TECH = [
  { text: '代码一次过', pinyin: 'daimayiciguo' },
  { text: '丝滑不卡顿', pinyin: 'sihuabukadun' },
  { text: '手速拉满了', pinyin: 'shousulamanle' },
  { text: '全键无冲突', pinyin: 'quanjianwuchongtu' },
  { text: '机械麻将音', pinyin: 'jixiemajiangyin' },
  { text: '闭眼狂飙', pinyin: 'biyankuangbiao' },
  { text: '零延迟响应', pinyin: 'lingyanchixiangying' },
  { text: '肌肉记忆觉醒', pinyin: 'jiroujiyijuexing' },
  { text: '连击停不住', pinyin: 'lianjitingbuzhu' },
  { text: '刷新最高分', pinyin: 'shuaxinzuigaofen' },
  { text: '双指如飞', pinyin: 'shuangzhirufei' },
  { text: '全屏满帧率', pinyin: 'quanpingmanzhenlv'.replace('lv', 'lu') },
  { text: '一键切换模式', pinyin: 'yijianqiehuanmoshi' },
  { text: '键盘侠本侠', pinyin: 'jianpanxiabenxia' },
  { text: '敲出火星子', pinyin: 'qiaochuhuoxingzi' },
  { text: '精准定位键', pinyin: 'jingzhundingweijian' },
  { text: '冲刺排行榜', pinyin: 'chongcipaihangbang' },
  { text: '突破极限值', pinyin: 'tupojixianzhi' },
  { text: '高能名场面', pinyin: 'gaonengmingchangmian' },
  { text: '稳如老狗', pinyin: 'wenrulaogou' },
  { text: '再来亿把', pinyin: 'zailaiyiba' },
  { text: '手残终结者', pinyin: 'shoucanzhongjiezhe' },
  { text: '节奏感拉满', pinyin: 'jiezouganlaman' },
  { text: '一秒五键', pinyin: 'yimiaowujian' },
  { text: '指尖起飞', pinyin: 'zhijianqifei' },
  { text: '完美收官', pinyin: 'wanmeishouguan' },
  { text: '绝佳手感', pinyin: 'juejiashougan' },
  { text: '盲打宗师', pinyin: 'mangdazongshi' },
  { text: '极速通关', pinyin: 'jisutongguan' },
  { text: '创造新纪录', pinyin: 'chuangzaoxinjilu' }
];

/* Replace the 2 words with ü/lv so every word has 100% unambiguous standard pinyin */
POOL_POEM[13] = { text: '行稳致远', pinyin: 'xingwenzhiyuan' };
POOL_TECH[11] = { text: '满帧顺滑', pinyin: 'manzhenshunhua' };

const POOL_ALL = POOL_DAILY.concat(POOL_MOOD, POOL_POEM, POOL_TECH);

export const WORD_PACKS = [
  { id: 'mix',   label: '随机混抽', words: POOL_ALL },
  { id: 'daily', label: '日常吐槽', words: POOL_DAILY },
  { id: 'mood',  label: '温柔心事', words: POOL_MOOD },
  { id: 'poem',  label: '诗词烟火', words: POOL_POEM },
  { id: 'tech',  label: '极速手速', words: POOL_TECH }
];

function mulberry32(seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleCopy(arr, seed) {
  var a = arr.slice();
  var rng = seed ? mulberry32(seed) : Math.random;
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(rng() * (i + 1));
    var tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/* 26-Key QWERTY definitions & real iPhone staggered coordinates */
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
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  }
  var p1 = QWERTY_POS[pressedId];
  var p2 = QWERTY_POS[targetId];
  if (!p1 || !p2) return 9;
  var ex = p1.x - p2.x;
  var ey = p1.y - p2.y;
  return Math.sqrt(ex * ex + ey * ey);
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

export const DEFAULT_VIBRATION_STRENGTH = 50; // 0..100, 默认中档
var VIBRATION_STRENGTH_KEY = 'blind_keyboard_vibration_strength_v2';
var LEGACY_VIBRATION_KEY = 'blind_keyboard_vibration_strength_v1';

function loadVibrationStrength() {
  try {
    var raw = window.localStorage.getItem(VIBRATION_STRENGTH_KEY);
    if (raw !== null && raw !== '') {
      var n = Number(raw);
      if (isFinite(n)) return Math.max(0, Math.min(100, Math.round(n)));
    }
    var old = window.localStorage.getItem(LEGACY_VIBRATION_KEY);
    if (old === 'light') return 25;
    if (old === 'medium') return 50;
    if (old === 'heavy') return 80;
  } catch (_) {}
  return DEFAULT_VIBRATION_STRENGTH;
}

function saveVibrationStrength() {
  try {
    window.localStorage.setItem(VIBRATION_STRENGTH_KEY, String(game.vibrationStrength));
  } catch (_) {}
}

export function vibrationStrengthWord(value) {
  if (value < 34) return '弱';
  if (value > 66) return '强';
  return '中';
}

export const game = {
  mode: '26',            // '26' | '9'
  themeIndex: 0,         // Default: 象牙白
  soundIndex: 0,         // 0: 麻将音, 1: 青轴脆响, 2: 茶轴轻敲
  vibration: 'off',      // Opt in for this session only, shared by both scenes.
  vibrationStrength: loadVibrationStrength(), // 0..100 slider value, default 50 (中档)
  packIndex: 0,          // Default: 随机混抽 (120 words shuffled!)
  deck: [],              // Shuffled queue for current round & skips
  deckCursor: 0,
  wordIndex: 0,          // 0..14 completed count pointer
  currentWord: null,
  typed: [],
  wordResults: [],
  score: 0,
  combo: 0,
  maxCombo: 0,
  totalKeys: 0,
  perfectKeys: 0,
  nearKeys: 0,
  missKeys: 0,
  distSum: 0,
  roundStartMs: 0,       // Starts on very first keystroke of round
  roundEndMs: 0,
  roundComplete: false,
  newBest: false,
  lastRank: -1,
  wordTransitionTimer: 0,
  feedbackText: '',
  feedbackKind: 'idle',
  shakeTime: 0,
  time: 0,
  showHome: true,        // Dual-mode start screen: 单机模式 vs 双人实时 PK
  showLeaderboard: false,
  lbFilter: 'all',       // 'all' | '26' | '9'
  lbSort: 'acc',         // 'acc' (准确率优先) | 'time' (用时最快)
  lbPage: 0,
  lbClearConfirm: false,
  keyAnims: createKeyAnimMap(),
  ripples: [],
  particles: [],
  popups: []
};

function drawNextWordFromDeck() {
  if (!game.deck.length || game.deckCursor >= game.deck.length) {
    game.deck = shuffleCopy(getPack().words);
    game.deckCursor = 0;
  }
  var w = game.deck[game.deckCursor++];
  /* Avoid exact same word twice in a row on reshuffle */
  if (game.currentWord && w && w.text === game.currentWord.text && game.deck.length > 1) {
    w = game.deck[game.deckCursor % game.deck.length];
    game.deckCursor++;
  }
  game.currentWord = w;
  return w;
}

export function getTheme() {
  return THEMES[game.themeIndex] || THEMES[1];
}

export function getPack() {
  return WORD_PACKS[game.packIndex] || WORD_PACKS[0];
}

export function getCurrentWord() {
  if (!game.currentWord) drawNextWordFromDeck();
  return game.currentWord;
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

var vibrationSession = 0;
var vibrationPanel = { open: false, dragId: null, geo: null };

export function vibrateKey(app) {
  if (game.vibration !== 'on') return;
  if (!app || typeof app.vibrate !== 'function') {
    game.vibration = 'unavailable';
    return;
  }
  var session = vibrationSession;
  var strength = game.vibrationStrength;
  app.vibrate(strength, function () {
    // A delayed failure from an earlier opt-in must not affect a new one.
    if (session === vibrationSession) game.vibration = 'unavailable';
  });
}

export function isVibrationPanelOpen() {
  return vibrationPanel.open;
}

export function openVibrationPanel() {
  vibrationPanel.open = true;
  vibrationPanel.dragId = null;
}

export function closeVibrationPanel() {
  vibrationPanel.open = false;
  vibrationPanel.dragId = null;
  vibrationPanel.geo = null;
}

export function toggleVibration(app) {
  vibrationSession += 1;
  game.vibration = game.vibration === 'on' ? 'off' : 'on';
  if (game.vibration === 'on') openVibrationPanel();
  else closeVibrationPanel();
  vibrateKey(app);
}

/* Right (switch) half turns vibration on/off; tapping the left label half
   while it is on opens the strength slider popover. Turning vibration on
   always opens the slider so it can be dragged straight away. */
export function handleVibrationTap(p, rect, app) {
  if (!hitTest(rect, p)) return false;
  if (game.vibration !== 'on') {
    toggleVibration(app);
    return true;
  }
  if (p.x >= getVibrationLayout(rect).switchX) toggleVibration(app);
  else openVibrationPanel();
  return true;
}

function vibrationPointerId(ev) {
  if (!ev) return 'mouse';
  if (typeof ev.identifier === 'number') return 't' + ev.identifier;
  if (typeof ev.pointerId === 'number') return 'p' + ev.pointerId;
  return 'mouse';
}

function setVibrationStrengthAt(p) {
  var g = vibrationPanel.geo;
  if (!g) return;
  var frac = (p.x - g.trackX1) / Math.max(1, g.trackX2 - g.trackX1);
  frac = Math.max(0, Math.min(1, frac));
  var next = Math.round(frac * 100);
  if (next === game.vibrationStrength) return;
  game.vibrationStrength = next;
  saveVibrationStrength();
}

/* Handles tap / drag for the strength slider popover. Returns true when the
   event belonged to the panel and must not reach the buttons underneath. */
export function handleVibrationPanelPointer(type, p, ev, app) {
  var st = vibrationPanel;
  if (!st.open) return false;
  if (game.vibration !== 'on') { closeVibrationPanel(); return false; }
  var g = st.geo;
  if (!g) return false;
  var id = vibrationPointerId(ev);
  if (type === 'pointerdown') {
    var inside = p.x >= g.x && p.x <= g.x + g.w && p.y >= g.y && p.y <= g.y + g.h;
    if (!inside) {
      // Tapping elsewhere dismisses the popover but still performs that tap.
      closeVibrationPanel();
      return false;
    }
    if (p.x >= g.trackX1 - 28 && p.x <= g.trackX2 + 28 && p.y >= g.trackY - 40 && p.y <= g.trackY + 40) {
      st.dragId = id;
      setVibrationStrengthAt(p);
    }
    return true;
  }
  if (type === 'pointermove') {
    if (st.dragId !== null && st.dragId === id) {
      setVibrationStrengthAt(p);
      return true;
    }
    return false;
  }
  if (type === 'pointerup' || type === 'pointercancel') {
    if (st.dragId !== null && st.dragId === id) {
      st.dragId = null;
      if (type === 'pointerup') vibrateKey(app);
      return true;
    }
  }
  return false;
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

export function openLeaderboard(filter) {
  game.showLeaderboard = true;
  game.lbPage = 0;
  game.lbClearConfirm = false;
  if (filter) game.lbFilter = filter;
}

export function closeLeaderboard() {
  game.showLeaderboard = false;
  game.lbClearConfirm = false;
}

export function resetRound(fixedSeed, fixedPackIndex) {
  if (typeof fixedPackIndex === 'number') {
    game.packIndex = ((fixedPackIndex % WORD_PACKS.length) + WORD_PACKS.length) % WORD_PACKS.length;
  }
  game.deck = shuffleCopy(getPack().words, fixedSeed || 0);
  game.deckCursor = 0;
  game.currentWord = null;
  drawNextWordFromDeck();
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
  game.roundStartMs = 0;
  game.roundEndMs = 0;
  game.roundComplete = false;
  game.newBest = false;
  game.lastRank = -1;
  game.wordTransitionTimer = 0;
  game.feedbackText = '';
  game.feedbackKind = 'idle';
  game.shakeTime = 0;
}

export function startPkRoundClock() {
  if (game.roundStartMs === 0) {
    game.roundStartMs = performance.now();
  }
}

/* Initialize first shuffled deck immediately on module load */
resetRound();

export function skipWord(audio) {
  if (game.roundComplete) {
    resetRound();
    return;
  }
  game.typed = [];
  game.wordTransitionTimer = 0;
  drawNextWordFromDeck();
  game.feedbackText = '已随机换新词 · 继续盲打';
  game.feedbackKind = 'idle';
  if (audio) audio.playKey(KEY_SOUNDS[game.soundIndex].id);
}

export function getLiveElapsedSec() {
  if (game.roundStartMs <= 0) return 0;
  var endMs = game.roundComplete && game.roundEndMs > 0 ? game.roundEndMs : performance.now();
  return Math.max(0, (endMs - game.roundStartMs) / 1000);
}

export function getLiveAccuracy() {
  if (game.totalKeys <= 0) return 100;
  return Math.round((game.perfectKeys / game.totalKeys) * 100);
}

export function computeRoundStats() {
  var acc = game.totalKeys > 0 ? Math.round((game.perfectKeys / game.totalKeys) * 100) : 0;
  var avgDist = game.totalKeys > 0 ? (game.distSum / game.totalKeys).toFixed(1) : '0.0';
  var rawDur = getLiveElapsedSec();
  var durSec = Number(Math.max(0.1, rawDur).toFixed(1));
  var kps = rawDur > 0.05 ? Number((game.totalKeys / rawDur).toFixed(1)) : 0;

  var grade = 'B';
  var title = '灵魂乱按师';
  var quote = '对着无字键盘，一顿盲敲敲出了专属密码';
  if (acc >= 92 && kps >= 3.0) {
    grade = 'S+';
    title = '极速盲打之神';
    quote = '又快又准！你的拇指自带激光制导';
  } else if (acc >= 88) {
    grade = 'S+';
    title = '盲打之神';
    quote = '闭着眼睛，指尖也牢牢记住每一个键位';
  } else if (acc >= 75) {
    grade = 'S';
    title = '肌肉记忆大师';
    quote = '不用看字母，你的拇指早已背下整块键盘';
  } else if (acc >= 56) {
    grade = 'A';
    title = '输入法老司机';
    quote = '偶有手滑，但核心键位拿捏得死死的';
  }
  var pkScoreInfo = computePkScore(acc, kps);

  return {
    accuracy: acc,
    avgDist: avgDist,
    maxCombo: game.maxCombo,
    durationSec: durSec,
    kps: kps,
    pkScore: pkScoreInfo.total,
    accScore: pkScoreInfo.accScore,
    speedBonus: pkScoreInfo.speedBonus,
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
  vibrateKey(app);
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
  if (game.wordTransitionTimer > 0) {
    game.wordTransitionTimer = 0;
    game.wordIndex += 1;
    drawNextWordFromDeck();
    game.typed = [];
  }
  var targetSeq = getTargetSequence();
  var idx = game.typed.length;
  if (idx >= targetSeq.length) return;

  if (game.roundStartMs === 0) {
    game.roundStartMs = performance.now();
  }

  var targetId = targetSeq[idx];
  var hit = classifyKeyHit(game.mode, keyId, targetId);
  var theme = getTheme();
  var soundId = KEY_SOUNDS[game.soundIndex].id;

  vibrateKey(app);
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

  /* Live sync PK progress on keystrokes (every 2 keys or word end) */
  var inPkPlaying = app && app.pk && app.pk.state.active && app.pk.state.phase === 'playing';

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
      game.roundEndMs = performance.now();
      var stats = computeRoundStats();
      if (app && app.store) {
        var res = app.store.recordRound({
          mode: game.mode,
          score: stats.pkScore,
          accuracy: stats.accuracy,
          avgDist: stats.avgDist,
          maxCombo: stats.maxCombo,
          kps: stats.kps,
          durationSec: stats.durationSec,
          grade: stats.grade,
          packLabel: inPkPlaying ? '双人PK' : getPack().label
        });
        game.newBest = !!(res && res.isNew);
        game.lastRank = res ? res.rank : -1;
      }
      if (inPkPlaying) {
        app.pk.finishMyRound({
          wordsDone: ROUND_SIZE,
          accuracy: stats.accuracy,
          durationSec: stats.durationSec,
          kps: stats.kps,
          pkScore: stats.pkScore,
          mode: game.mode,
          finished: true
        });
      }
      if (app && app.audio) app.audio.playRoundClear();
    } else {
      game.wordTransitionTimer = 0.34;
      if (inPkPlaying) {
        var mid = computeRoundStats();
        app.pk.updateMyProgress({
          wordsDone: game.wordResults.length,
          accuracy: mid.accuracy,
          durationSec: mid.durationSec,
          kps: mid.kps,
          pkScore: mid.pkScore,
          mode: game.mode,
          finished: false
        });
      }
      if (app && app.audio) app.audio.playWordClear();
    }
  } else if (inPkPlaying && (game.totalKeys % 4 === 0)) {
    var live = computeRoundStats();
    app.pk.updateMyProgress({
      wordsDone: game.wordResults.length,
      accuracy: live.accuracy,
      durationSec: live.durationSec,
      kps: live.kps,
      pkScore: live.pkScore,
      mode: game.mode,
      finished: false
    });
  }
}

export function updateGame(dt) {
  game.time += dt;
  if (game.shakeTime > 0) game.shakeTime = Math.max(0, game.shakeTime - dt);

  if (game.wordTransitionTimer > 0) {
    game.wordTransitionTimer -= dt;
    if (game.wordTransitionTimer <= 0) {
      game.wordTransitionTimer = 0;
      game.wordIndex += 1;
      drawNextWordFromDeck();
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

/* Offscreen-cached 2.5D tilted designer blank-keycap studio wallpaper (zero letters, crisp at any DPR) */
var bgCache = { key: '', canvas: null };

var WALLPAPER_PALETTES = {
  violet: {
    plate: '#0B0718',
    base: [
      { top: '#241C40', side: '#140F28', rim: 'rgba(216, 200, 255, 0.14)' },
      { top: '#2D234E', side: '#1A1332', rim: 'rgba(216, 200, 255, 0.16)' },
      { top: '#3B2D64', side: '#231942', rim: 'rgba(224, 210, 255, 0.18)' }
    ],
    accents: [
      { top: '#D98E6F', side: '#9B5A41', rim: 'rgba(255, 232, 220, 0.34)' }, // warm rose-peach
      { top: '#8369CF', side: '#523C94', rim: 'rgba(236, 226, 255, 0.30)' }, // twilight lavender
      { top: '#CBC3E6', side: '#9085B5', rim: 'rgba(255, 255, 255, 0.42)' }  // soft pearl
    ],
    homing: 'rgba(255, 245, 255, 0.46)',
    shadow: 'rgba(4, 2, 12, 0.65)'
  },
  glacier: {
    plate: '#05101E',
    base: [
      { top: '#142B46', side: '#0B1A2D', rim: 'rgba(186, 230, 253, 0.14)' },
      { top: '#1B385A', side: '#10243C', rim: 'rgba(186, 230, 253, 0.16)' },
      { top: '#254B73', side: '#16304E', rim: 'rgba(186, 230, 253, 0.20)' }
    ],
    accents: [
      { top: '#34A9DC', side: '#1B7099', rim: 'rgba(224, 246, 255, 0.36)' }, // arctic cyan
      { top: '#4EC2A2', side: '#2D846D', rim: 'rgba(220, 255, 245, 0.32)' }, // aurora mint
      { top: '#CBE4F5', side: '#8FB2CA', rim: 'rgba(255, 255, 255, 0.44)' }  // snow frost
    ],
    homing: 'rgba(224, 246, 255, 0.48)',
    shadow: 'rgba(2, 8, 18, 0.66)'
  },
  ivory: {
    plate: '#DCD4C4',
    base: [
      { top: '#F6F2E9', side: '#D3C9B6', rim: 'rgba(255, 255, 255, 0.85)' },
      { top: '#EDE6D9', side: '#C8BDA8', rim: 'rgba(255, 255, 255, 0.72)' },
      { top: '#E3DACB', side: '#BEB29B', rim: 'rgba(255, 255, 255, 0.62)' }
    ],
    accents: [
      { top: '#DC9A56', side: '#A66C30', rim: 'rgba(255, 242, 224, 0.55)' }, // retro amber
      { top: '#83A78B', side: '#597A60', rim: 'rgba(235, 250, 238, 0.45)' }, // matcha sage
      { top: '#434F63', side: '#293241', rim: 'rgba(210, 220, 235, 0.24)' }  // slate charcoal
    ],
    homing: 'rgba(42, 52, 66, 0.40)',
    shadow: 'rgba(72, 60, 42, 0.26)'
  }
};

function renderBlankKeycapWallpaper(theme, cw, ch) {
  var off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  var c = off.getContext('2d');
  var pal = WALLPAPER_PALETTES[theme.id] || WALLPAPER_PALETTES.violet;

  /* Studio base plate gradient */
  var bg = c.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bgMid);
  bg.addColorStop(1, theme.bgBot);
  c.fillStyle = bg;
  c.fillRect(0, 0, cw, ch);

  /* Responsive blank mechanical keycap grid tilted along an original +9.5deg designer diagonal */
  var unit = Math.max(38, Math.round(Math.min(cw, ch) * 0.118));
  var keyH = Math.round(unit * 0.94);
  var gap = Math.max(6, Math.round(unit * 0.14));
  var depth = Math.max(5, Math.round(unit * 0.14));
  var rad = Math.max(7, Math.round(unit * 0.19));

  c.save();
  c.translate(cw * 0.5, ch * 0.44);
  c.rotate(9.5 * Math.PI / 180);

  var diag = Math.ceil(Math.hypot(cw, ch)) + unit * 4;
  var stepY = keyH + gap;
  var numRows = Math.ceil(diag / stepY) + 2;
  var startRow = -Math.floor(numRows / 2);

  /* Deterministic staggered custom-keyboard width pattern (1u + realistic 1.5u/2u/2.75u modifiers, zero text) */
  var rowStaggers = [0, 0.36, 0.62, 0.18, 0.48];

  function hash(r, col) {
    var h = ((r + 71) * 73856093) ^ ((col + 137) * 19349663);
    h = ((h >> 13) ^ h) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) % 1000;
  }

  for (var r = startRow; r <= startRow + numRows; r++) {
    var stagger = rowStaggers[((r % rowStaggers.length) + rowStaggers.length) % rowStaggers.length];
    var y = r * stepY;
    var x = -diag * 0.52 + stagger * unit;
    var col = 0;

    while (x < diag * 0.54) {
      var h = hash(r, col);
      /* Occasional realistic wider blank modifier / spacebar cap for mechanical authenticity */
      var mult = 1;
      if (h > 925) mult = 2.15;
      else if (h > 855) mult = 1.55;
      var w = Math.round(unit * mult + (mult > 1 ? gap * (mult - 1) : 0));

      /* Pick matte base vs scattered designer accent colorway (~28% accent keys) */
      var sw;
      if (h < 105) sw = pal.accents[0];
      else if (h < 195) sw = pal.accents[1];
      else if (h < 275) sw = pal.accents[2];
      else sw = pal.base[h % pal.base.length];

      /* Subtle recessed shadow under keycap */
      fillRoundRect(c, x + 2, y + depth + 3, w, keyH, rad);
      c.fillStyle = pal.shadow;
      c.fill();

      /* 2.5D Keycap lower skirt / wall */
      fillRoundRect(c, x, y + depth, w, keyH, rad);
      c.fillStyle = sw.side;
      c.fill();

      /* Sculpted matte PBT top face */
      fillRoundRect(c, x + 1, y, w - 2, keyH - 2, Math.max(5, rad - 1));
      c.fillStyle = sw.top;
      c.fill();

      /* Delicate studio top-edge specular rim */
      c.strokeStyle = sw.rim;
      c.lineWidth = Math.max(1, unit * 0.025);
      c.stroke();

      /* Subtle concave center sheen on larger/accent keys */
      var dishPad = Math.max(4, Math.round(unit * 0.12));
      if (w - dishPad * 2 > 14 && keyH - dishPad * 2 > 14) {
        fillRoundRect(c, x + dishPad, y + dishPad * 0.7, w - dishPad * 2, keyH - dishPad * 1.9, Math.max(4, rad * 0.55));
        c.fillStyle = theme.id === 'ivory' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.045)';
        c.fill();
      }

      /* Occasional tiny blind-typing homing bar (no letters!) */
      if (mult === 1 && (h === 412 || h === 618 || (r === -4 && (col === 4 || col === 7)))) {
        var barW = Math.max(10, Math.round(unit * 0.24));
        var barH = Math.max(2, Math.round(unit * 0.05));
        fillRoundRect(c, x + (w - barW) * 0.5, y + keyH * 0.70, barW, barH, barH * 0.5);
        c.fillStyle = pal.homing;
        c.fill();
      }

      x += w + gap;
      col += 1;
    }
  }
  c.restore();

  /* Balanced depth veil: top showcase stays vivid & unmistakable, lower area softens gently behind UI */
  var veil = c.createLinearGradient(0, 0, 0, ch);
  if (theme.id === 'ivory') {
    veil.addColorStop(0, 'rgba(244, 239, 229, 0.10)');
    veil.addColorStop(0.24, 'rgba(244, 239, 229, 0.22)');
    veil.addColorStop(0.60, 'rgba(244, 239, 229, 0.42)');
    veil.addColorStop(1, 'rgba(232, 224, 210, 0.58)');
  } else if (theme.id === 'glacier') {
    veil.addColorStop(0, 'rgba(5, 16, 30, 0.14)');
    veil.addColorStop(0.24, 'rgba(6, 20, 38, 0.28)');
    veil.addColorStop(0.60, 'rgba(6, 18, 34, 0.52)');
    veil.addColorStop(1, 'rgba(5, 14, 28, 0.72)');
  } else {
    veil.addColorStop(0, 'rgba(11, 7, 24, 0.12)');
    veil.addColorStop(0.24, 'rgba(14, 10, 29, 0.26)');
    veil.addColorStop(0.60, 'rgba(14, 10, 29, 0.50)');
    veil.addColorStop(1, 'rgba(10, 7, 22, 0.70)');
  }
  c.fillStyle = veil;
  c.fillRect(0, 0, cw, ch);

  var rg = c.createRadialGradient(cw * 0.5, ch * 0.30, 10, cw * 0.5, ch * 0.30, Math.max(cw, ch) * 0.48);
  rg.addColorStop(0, theme.aura);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = rg;
  c.fillRect(0, 0, cw, ch);

  return off;
}

export function drawFullBleedBackground(ctx, cw, ch) {
  var theme = getTheme();
  var cacheKey = theme.id + ':' + cw + 'x' + ch;
  if (!bgCache.canvas || bgCache.key !== cacheKey) {
    bgCache.canvas = renderBlankKeycapWallpaper(theme, cw, ch);
    bgCache.key = cacheKey;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCache.canvas, 0, 0);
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

  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, word.text, cx, topY + (compact ? 26 : 32), cardW - 40, compact ? 46 : 54, 32, font, '800');

  /* Pinyin / T9 recessed tactile slots (wrap cleanly to 2 rows if > 11 chars) */
  var maxCols = n > 11 ? Math.ceil(n / 2) : n;
  var rows = n > maxCols ? [maxCols, n - maxCols] : [n];
  var slotGap = 7;
  var maxRowW = cardW - 36;
  var slotSize = Math.min(compact ? 46 : 52, Math.floor((maxRowW - slotGap * (maxCols - 1)) / maxCols));
  var slotH = rows.length === 1 ? Math.min(compact ? 48 : 54, slotSize + 4) : (compact ? 36 : 42);
  var baseSlotY = rows.length === 1 ? topY + (compact ? 66 : 80) : topY + (compact ? 58 : 68);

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
        ctx.font = '800 ' + Math.max(16, Math.floor(slotH * 0.48)) + 'px ' + font;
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

  var infoY = rows.length === 1 ? baseSlotY + slotH + (compact ? 22 : 26) : baseSlotY + slotH * 2 + 6 + (compact ? 18 : 22);
  var modeText = (game.mode === '9' ? '九键 ' : '全拼 ') + n + ' 键位 · ' + game.typed.length + '/' + n;
  var subText = game.feedbackText ? (modeText + '   |   ' + game.feedbackText) : (modeText + '  ·  ' + getPack().label);
  var fbCol = theme.textSecondary;
  if (game.feedbackText) {
    if (game.feedbackKind === 'perfect') fbCol = theme.perfect;
    else if (game.feedbackKind === 'near') fbCol = theme.near;
    else if (game.feedbackKind === 'miss') fbCol = theme.miss;
  }
  ctx.fillStyle = fbCol;
  drawFittedText(ctx, subText, cx, infoY, cardW - 34, compact ? 21 : 23, 16, font, '600');
}

/* Strictly aspect-locked proportional real iPhone 26-key & 9-key keyboard layout */
export function buildKeyboardLayout(cx, topY, maxChassisW, maxChassisH) {
  var legendH = 44;
  var padX = 10;
  var padTop = 14;
  var chassisW = maxChassisW;

  if (game.mode === '9') {
    var unitsW9 = 4.74;
    var unitsH9 = 3 * 0.58 + 2 * 0.11;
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
    return {
      chassis: { x: Math.round(cx - chassisW / 2), y: topY, w: chassisW, h: padTop + gridH9 + legendH },
      keys: keys9,
      decorKeys: [{ x: startX9, y: topY + padTop, w: railW, h: gridH9, kind: 'rail' }],
      backspace: { id: 'backspace', x: gridStartX + kWi9 * 3 + gapX9 * 3, y: topY + padTop, w: bsW9, h: gridH9 }
    };
  }

  var gapRatioX = 0.17;
  var keyRatioH = 1.28;
  var gapRatioY = 0.28;
  var unitsW26 = 10 + 9 * gapRatioX;
  var unitsH26 = 3 * keyRatioH + 2 * gapRatioY;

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
  for (var c0 = 0; c0 < 10; c0++) {
    keys26.push({ id: QWERTY_ROWS[0][c0], homing: false, x: row0X + c0 * stepX, y: topY + padTop, w: qW, h: qH });
  }
  var row1W = qW * 9 + qGapX * 8;
  var row1X = Math.round(cx - row1W / 2);
  var row1Y = topY + padTop + qH + qGapY;
  for (var c1 = 0; c1 < 9; c1++) {
    var id1 = QWERTY_ROWS[1][c1];
    keys26.push({ id: id1, homing: id1 === 'f' || id1 === 'j', x: row1X + c1 * stepX, y: row1Y, w: qW, h: qH });
  }
  var row2W = qW * 7 + qGapX * 6;
  var row2X = Math.round(cx - row2W / 2);
  var row2Y = topY + padTop + (qH + qGapY) * 2;
  for (var c2 = 0; c2 < 7; c2++) {
    keys26.push({ id: QWERTY_ROWS[2][c2], homing: false, x: row2X + c2 * stepX, y: row2Y, w: qW, h: qH });
  }

  var sideGap = Math.max(8, Math.round(qGapX * 1.35));
  var shiftRect = { x: row0X, y: row2Y, w: Math.max(qW, row2X - sideGap - row0X), h: qH, kind: 'shift' };
  var bsX = row2X + row2W + sideGap;
  var bsRect26 = { id: 'backspace', x: bsX, y: row2Y, w: Math.max(qW, row0Right - bsX), h: qH };

  return {
    chassis: { x: Math.round(cx - chassisW / 2), y: topY, w: chassisW, h: padTop + qH * 3 + qGapY * 2 + legendH },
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

  fillRoundRect(ctx, ch.x, ch.y, ch.w, ch.h, 24);
  ctx.fillStyle = theme.chassisBg;
  ctx.fill();
  ctx.strokeStyle = theme.chassisBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  for (var i = 0; i < layout.keys.length; i++) {
    var k = layout.keys[i];
    var ka = game.keyAnims[k.id] || { press: 0, flash: 0, flashKind: 'perfect', ghost: 0 };
    var pressY = ka.press * 4.5;
    var kx = k.x;
    var ky = k.y + pressY;
    var kw = k.w;
    var kh = k.h - pressY * 0.35;
    var rad = game.mode === '9' ? 16 : 11;

    fillRoundRect(ctx, kx, k.y + 5, kw, k.h - 2, rad);
    ctx.fillStyle = theme.keyShadow;
    ctx.fill();

    fillRoundRect(ctx, kx, ky, kw, kh, rad);
    var kg = ctx.createLinearGradient(kx, ky, kx, ky + kh);
    kg.addColorStop(0, theme.keyTop);
    kg.addColorStop(1, theme.keyBot);
    ctx.fillStyle = kg;
    ctx.fill();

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

    fillRoundRect(ctx, kx + 1.5, ky + 1.5, kw - 3, kh * 0.32, Math.max(6, rad - 2));
    ctx.fillStyle = theme.keyHighlight;
    ctx.globalAlpha = theme.id === 'ivory' ? 0.55 : 0.16;
    ctx.fill();
    ctx.globalAlpha = 1;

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

    if (k.homing) {
      var hw = game.mode === '9' ? 28 : 16;
      fillRoundRect(ctx, kx + kw / 2 - hw / 2, ky + kh / 2 - 2, hw, 4, 2);
      ctx.fillStyle = theme.homing;
      ctx.fill();
    }
  }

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
          ctx.arc(dcx, dcy + dot * 24, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  if (layout.backspace) {
    var b = layout.backspace;
    var ba = game.keyAnims.backspace || { press: 0 };
    var bPy = ba.press * 4.5;
    var bRad = game.mode === '9' ? 16 : 12;
    fillRoundRect(ctx, b.x, b.y + 5, b.w, b.h - 2, bRad);
    ctx.fillStyle = theme.keyShadow;
    ctx.fill();
    fillRoundRect(ctx, b.x, b.y + bPy, b.w, b.h - bPy * 0.35, bRad);
    var bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    bg.addColorStop(0, theme.bsTop);
    bg.addColorStop(1, theme.bsBot);
    ctx.fillStyle = bg;
    ctx.fill();
    drawBackspaceIcon(ctx, b.x + b.w / 2, b.y + bPy + b.h / 2, 28, theme.bsIcon);
  }

  var legY = ch.y + ch.h - 20;
  var homingTip = game.mode === '9' ? '5 键中央定位凸起' : 'F/J 定位凸起';
  var items = [
    { color: theme.perfect, label: '命中' },
    { color: theme.near, label: '偏一键' },
    { color: theme.miss, label: '偏远' },
    { color: null, label: homingTip }
  ];
  ctx.font = '500 20px ' + font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  var widths = [];
  var sumW = 0;
  for (var m = 0; m < items.length; m++) {
    var tw = ctx.measureText(items[m].label).width + (items[m].color ? 18 : 0);
    widths.push(tw);
    sumW += tw;
  }
  var legGap = Math.max(14, (ch.w - 40 - sumW) / (items.length - 1));
  var curX = ch.x + 20;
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
  var danger = opts && opts.danger;
  var radius = (opts && opts.radius) || 20;
  var textSize = (opts && opts.fontSize) || 26;

  fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  if (primary) {
    var g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    g.addColorStop(0, theme.ctaTop);
    g.addColorStop(1, theme.ctaBot);
    ctx.fillStyle = g;
    ctx.fill();
  } else if (danger) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fill();
    ctx.strokeStyle = theme.miss;
    ctx.lineWidth = 1.8;
    ctx.stroke();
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
  ctx.fillStyle = primary ? theme.ctaText : danger ? theme.miss : active ? theme.pillActiveText : theme.textPrimary;
  drawFittedText(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, rect.w - 18, textSize, 16, font, primary || active ? '700' : '600');
}

export function getVibrationLayout(rect) {
  var small = rect.w < 130;
  var size = small ? (rect.w < 106 ? 17 : 19) : (rect.w >= 180 ? 24 : 21);
  var h = size + (small ? 7 : 12);
  var gap = small ? 6 : 10;
  var cx = rect.x + rect.w / 2;
  var cy = rect.y + rect.h / 2;
  var switchX = cx + size + gap / 2 - h;
  return {
    small: small, size: size, h: h, gap: gap, cx: cx, cy: cy, switchX: switchX,
    switchRect: { x: switchX, y: cy - h / 2, w: h * 2, h: h }
  };
}

export function drawVibrationButton(ctx, rect, font) {
  var unavailable = game.vibration === 'unavailable';
  var enabled = game.vibration === 'on';
  var L = getVibrationLayout(rect);
  var small = L.small, size = L.size, h = L.h, gap = L.gap, cx = L.cx, cy = L.cy;
  var label = enabled ? (vibrationStrengthWord(game.vibrationStrength) + '振') : '振动';
  drawPillButton(ctx, rect, unavailable ? '振动不可用' : '', { radius: rect.h < 60 ? 14 : 18, fontSize: size }, font);
  if (unavailable) return;

  var x = L.switchX;
  drawFittedText(ctx, label, cx - h - gap / 2, cy + 1, size * 2, size, 16, font, '700');
  fillRoundRect(ctx, x, cy - h / 2, h * 2, h, h / 2);
  ctx.fillStyle = enabled ? '#15803D' : '#647084';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x + h * (enabled ? 1.5 : 0.5), cy, h / 2 - (small ? 3 : 4), 0, Math.PI * 2);
  ctx.fill();
  drawFittedText(ctx, enabled ? '开' : '关', x + h * (enabled ? 0.55 : 1.45), cy + 1, h - 6, size - 3, 16, font, '700');
}

/* Floating strength slider popover, drawn near the vibration control that
   opened it. The geometry stored here is reused by handleVibrationPanelPointer. */
export function drawVibrationPanel(ctx, app, anchor) {
  if (!vibrationPanel.open || game.vibration !== 'on' || !anchor) {
    vibrationPanel.geo = null;
    return;
  }
  var viewW = app.viewW || 720;
  var viewH = app.viewH || 1280;
  var theme = getTheme();
  var w = Math.min(440, viewW - 32);
  var h = 136;
  var x = Math.max(16, Math.min(viewW - 16 - w, anchor.x + anchor.w / 2 - w / 2));
  var y = anchor.y + anchor.h + 12;
  if (y + h > viewH - 12) y = Math.max(12, viewH - h - 12);
  var trackX1 = x + 32;
  var trackX2 = x + w - 32;
  var trackY = y + 84;
  var strength = Math.max(0, Math.min(100, game.vibrationStrength));
  var thumbX = trackX1 + (trackX2 - trackX1) * (strength / 100);
  vibrationPanel.geo = { x: x, y: y, w: w, h: h, trackX1: trackX1, trackX2: trackX2, trackY: trackY };

  app.applyDesignTransform(ctx);
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  fillRoundRect(ctx, x, y, w, h, 24);
  ctx.fillStyle = theme.cardBg;
  ctx.fill();
  ctx.restore();
  fillRoundRect(ctx, x, y, w, h, 24);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.textPrimary;
  ctx.font = '800 22px ' + app.font;
  ctx.fillText('振动强度', x + 24, y + 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  ctx.font = '800 20px ' + app.font;
  ctx.fillText(vibrationStrengthWord(strength) + ' ' + Math.round(strength) + '%', x + w - 24, y + 36);

  fillRoundRect(ctx, trackX1, trackY - 6, trackX2 - trackX1, 12, 6);
  ctx.fillStyle = 'rgba(120, 132, 152, 0.32)';
  ctx.fill();
  if (thumbX > trackX1 + 2) {
    fillRoundRect(ctx, trackX1, trackY - 6, thumbX - trackX1, 12, 6);
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(thumbX, trackY, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(thumbX, trackY, 15, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.textSecondary;
  ctx.font = '600 16px ' + app.font;
  ctx.textAlign = 'left';
  ctx.fillText('弱', trackX1, y + 116);
  ctx.textAlign = 'right';
  ctx.fillText('强', trackX2, y + 116);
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
    ctx.font = '800 28px ' + font;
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
  var cardH = Math.max(300, Math.min(maxH || 348, 360));
  var compact = cardH < 326;
  var x = cx - width / 2;

  fillRoundRect(ctx, x, y, width, cardH, 24);
  ctx.fillStyle = theme.id === 'ivory' ? 'rgba(255, 253, 248, 0.98)' : 'rgba(18, 13, 35, 0.97)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  var badgeW = 90, badgeH = compact ? 40 : 46;
  fillRoundRect(ctx, cx - badgeW / 2, y + 14, badgeW, badgeH, 13);
  var bg = ctx.createLinearGradient(cx, y + 14, cx, y + 60);
  bg.addColorStop(0, theme.ctaTop);
  bg.addColorStop(1, theme.ctaBot);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = theme.ctaText;
  ctx.font = '800 ' + (compact ? 26 : 30) + 'px ' + font;
  ctx.fillText(stats.grade, cx, y + 14 + badgeH / 2 + 1);

  var rankTag = game.lastRank > 0 ? (' · 个人榜 #' + game.lastRank) : '';
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, (game.mode === '9' ? '9键' : '26键') + ' · ' + stats.title + (game.newBest ? ' · 新纪录!' : rankTag), cx, y + (compact ? 72 : 82), width - 32, compact ? 25 : 28, 19, font, '700');
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(ctx, stats.quote, cx, y + (compact ? 100 : 114), width - 32, compact ? 19 : 21, 15, font, '500');

  /* 3 High-impact metrics: 计时用时 | 精准准确率 | 平均手速 */
  var tileGap = 10;
  var tileW = Math.floor((width - 40 - tileGap * 2) / 3);
  var tileY = y + (compact ? 120 : 138);
  var tileH = compact ? 74 : 84;
  var metrics = [
    { val: stats.durationSec.toFixed(1) + 's', lbl: '本轮用时', col: theme.accent },
    { val: stats.accuracy + '%', lbl: '精准准确率', col: theme.perfect },
    { val: stats.kps + ' 键/秒', lbl: '平均手速', col: theme.near }
  ];
  var tStart = cx - (tileW * 3 + tileGap * 2) / 2;
  for (var i = 0; i < 3; i++) {
    var tx = tStart + i * (tileW + tileGap);
    fillRoundRect(ctx, tx, tileY, tileW, tileH, 14);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = metrics[i].col;
    drawFittedText(ctx, metrics[i].val, tx + tileW / 2, tileY + Math.round(tileH * 0.36), tileW - 10, compact ? 24 : 26, 17, font, '800');
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(ctx, metrics[i].lbl, tx + tileW / 2, tileY + Math.round(tileH * 0.74), tileW - 8, compact ? 18 : 19, 14, font, '500');
  }

  /* 3 action buttons: 再来一轮(新词) | 查看排行榜 | 切9/26键 */
  var btnH = compact ? 70 : 78;
  var btnY = y + cardH - btnH - 14;
  var btnGap = 10;
  var btnW = Math.floor((width - 40 - btnGap * 2) / 3);
  var replayRect = { x: x + 20, y: btnY, w: btnW, h: btnH };
  var boardRect = { x: x + 20 + btnW + btnGap, y: btnY, w: btnW, h: btnH };
  var switchRect = { x: x + 20 + (btnW + btnGap) * 2, y: btnY, w: btnW, h: btnH };
  drawPillButton(ctx, replayRect, '换新词再打', { radius: 16, fontSize: compact ? 20 : 22 }, font);
  drawPillButton(ctx, boardRect, '本地排行榜', { primary: true, radius: 16, fontSize: compact ? 20 : 22 }, font);
  drawPillButton(ctx, switchRect, game.mode === '26' ? '切 9 键 →' : '切 26 键 →', { radius: 16, fontSize: compact ? 20 : 22 }, font);

  if (buttonsOut) {
    buttonsOut.replayRect = replayRect;
    buttonsOut.boardRect = boardRect;
    buttonsOut.switchRect = switchRect;
  }
}

/* ---------- In-Canvas Local Personal Leaderboard Overlay (100% Canvas 2D) ---------- */

export function drawLeaderboardOverlay(ctx, app, buttonsOut) {
  var theme = getTheme();
  var vw = app.viewW || DESIGN_W;
  var vh = app.viewH || 1280;
  var sa = app.regions ? app.regions.safeArea : app.box;
  var cx = vw / 2;

  /* Dim backdrop covering full design viewport */
  ctx.save();
  ctx.fillStyle = theme.id === 'ivory' ? 'rgba(26, 33, 46, 0.56)' : 'rgba(5, 3, 14, 0.78)';
  ctx.fillRect(-100, -100, vw + 200, vh + 200);
  ctx.restore();

  var availH = Math.max(580, sa.bottom - sa.top);
  var panelW = Math.min(vw - 24, 676);
  var panelH = Math.min(availH - 24, 1080);
  var px = Math.round(cx - panelW / 2);
  var py = Math.round(sa.top + (availH - panelH) / 2);

  fillRoundRect(ctx, px, py, panelW, panelH, 28);
  ctx.fillStyle = theme.id === 'ivory' ? '#FAF7F0' : (theme.id === 'glacier' ? '#0A1C30' : '#140E27');
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textBaseline = 'middle';

  /* Header */
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.textPrimary;
  drawFittedText(ctx, '个人本地排行榜', px + 26, py + 42, panelW - 160, 34, 24, app.font, '800');
  var closeBtn = { x: px + panelW - 118, y: py + 18, w: 94, h: 48 };
  drawPillButton(ctx, closeBtn, '关闭', { radius: 14, fontSize: 21 }, app.font);

  /* Summary banner */
  var store = app.store;
  var allRecs = store ? store.records : [];
  var bestAcc = store ? store.bestAcc : 0;
  var bestKps = store ? store.bestKps : 0;
  var fastestSec = 0;
  for (var fi = 0; fi < allRecs.length; fi++) {
    var dsec = allRecs[fi].durationSec || 0;
    if (dsec > 0 && (fastestSec === 0 || dsec < fastestSec)) fastestSec = dsec;
  }
  var sumY = py + 80;
  fillRoundRect(ctx, px + 22, sumY, panelW - 44, 58, 15);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.textSecondary;
  drawFittedText(
    ctx,
    '共 ' + allRecs.length + ' 场   ·   最快 ' + (fastestSec > 0 ? fastestSec.toFixed(1) + 's' : '--') + '   ·   最高准率 ' + bestAcc + '%   ·   最快 ' + bestKps + ' 键/秒',
    cx,
    sumY + 30,
    panelW - 60,
    20,
    14,
    app.font,
    '600'
  );

  /* Filter + Sort row: 全部 | 26键 | 9键 | 排序切换 */
  var tabY = sumY + 70;
  var tabGap = 8;
  var sortBtnW = 148;
  var filterAreaW = panelW - 44 - sortBtnW - tabGap;
  var tabW = Math.floor((filterAreaW - tabGap * 2) / 3);
  var filterDefs = [
    { id: 'all', label: '全部' },
    { id: '26',  label: '26 键' },
    { id: '9',   label: '9 键' }
  ];
  var filterBtns = [];
  for (var f = 0; f < filterDefs.length; f++) {
    var fr = { id: filterDefs[f].id, x: px + 22 + f * (tabW + tabGap), y: tabY, w: tabW, h: 50 };
    drawPillButton(ctx, fr, filterDefs[f].label, { active: game.lbFilter === fr.id, radius: 13, fontSize: 20 }, app.font);
    filterBtns.push(fr);
  }
  var sortBtn = { x: px + panelW - 22 - sortBtnW, y: tabY, w: sortBtnW, h: 50 };
  drawPillButton(ctx, sortBtn, game.lbSort === 'time' ? '按用时最快' : '按准确率高', { active: true, radius: 13, fontSize: 19 }, app.font);

  /* Ranked list area */
  var listTop = tabY + 64;
  var bottomBarH = 74;
  var pagerH = 44;
  var listBottom = py + panelH - bottomBarH - pagerH - 22;
  var listH = Math.max(200, listBottom - listTop);
  var rowH = 76;
  var rowGap = 10;
  var pageSize = Math.max(3, Math.floor((listH + rowGap) / (rowH + rowGap)));

  var filtered = store ? store.getRecords(game.lbFilter, game.lbSort) : [];
  var totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (game.lbPage >= totalPages) game.lbPage = totalPages - 1;
  if (game.lbPage < 0) game.lbPage = 0;

  if (filtered.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textSecondary;
    drawFittedText(ctx, '还没有本地记录', cx, listTop + listH * 0.40, panelW - 80, 30, 22, app.font, '700');
    ctx.fillStyle = theme.textMuted;
    drawFittedText(ctx, '打完一轮 15 词就会自动记录用时与准确率', cx, listTop + listH * 0.56, panelW - 80, 22, 17, app.font, '500');
  } else {
    var startIdx = game.lbPage * pageSize;
    var slice = filtered.slice(startIdx, startIdx + pageSize);
    for (var i = 0; i < slice.length; i++) {
      var rec = slice[i];
      var rank = startIdx + i + 1;
      var ry = listTop + i * (rowH + rowGap);
      var isLatest = store && store.lastRecordId && rec.id === store.lastRecordId;

      fillRoundRect(ctx, px + 22, ry, panelW - 44, rowH, 16);
      ctx.fillStyle = isLatest ? theme.slotActive : theme.pillBg;
      ctx.fill();
      if (isLatest) {
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      /* Rank badge */
      var rankColor = rank === 1 ? '#FBBF24' : rank === 2 ? '#CBD5E1' : rank === 3 ? '#F59E0B' : theme.textMuted;
      ctx.textAlign = 'center';
      ctx.fillStyle = rankColor;
      ctx.font = '800 ' + (rank <= 3 ? 28 : 24) + 'px ' + app.font;
      ctx.fillText('#' + rank, px + 56, ry + rowH / 2 + 1);

      /* Headline: 用时 + 准确率 + 模式 */
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textPrimary;
      var secTxt = (typeof rec.durationSec === 'number' ? rec.durationSec.toFixed(1) : '0.0') + 's';
      var topLine = '用时 ' + secTxt + '  ·  准确率 ' + rec.accuracy + '%  ·  ' + (rec.mode === '9' ? '9键' : '26键') + (isLatest ? ' [最新]' : '');
      drawFittedText(ctx, topLine, px + 94, ry + 26, panelW - 220, 24, 17, app.font, '700');

      /* Sub line: 手速 + 评级 + 词库 */
      ctx.fillStyle = theme.textSecondary;
      var subLine = (rec.kps || 0) + ' 键/秒  ·  ' + rec.grade + '级  ·  ' + (rec.maxCombo || 0) + '连击  ·  ' + (rec.packLabel || '随机混抽');
      drawFittedText(ctx, subLine, px + 94, ry + 54, panelW - 220, 19, 14, app.font, '500');

      /* Right timestamp */
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textMuted;
      drawFittedText(ctx, rec.dateText || '', px + panelW - 36, ry + rowH / 2 + 1, 118, 18, 14, app.font, '500');
    }
  }

  /* Pager row */
  var pagerY = py + panelH - bottomBarH - pagerH - 14;
  var prevBtn = null;
  var nextBtn = null;
  if (totalPages > 1) {
    prevBtn = { x: px + 22, y: pagerY, w: 120, h: 42 };
    nextBtn = { x: px + panelW - 142, y: pagerY, w: 120, h: 42 };
    drawPillButton(ctx, prevBtn, '← 上一页', { radius: 12, fontSize: 19 }, app.font);
    drawPillButton(ctx, nextBtn, '下一页 →', { radius: 12, fontSize: 19 }, app.font);
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textSecondary;
    ctx.font = '600 20px ' + app.font;
    ctx.fillText((game.lbPage + 1) + ' / ' + totalPages, cx, pagerY + 22);
  }

  /* Bottom action buttons */
  var botY = py + panelH - bottomBarH - 8;
  var clearW = Math.round((panelW - 56) * 0.36);
  var clearBtn = { x: px + 22, y: botY, w: clearW, h: 66 };
  var backBtn = { x: px + 22 + clearW + 12, y: botY, w: panelW - 56 - clearW, h: 66 };
  drawPillButton(ctx, clearBtn, game.lbClearConfirm ? '再点确认清空' : '清空记录', { danger: game.lbClearConfirm, radius: 18, fontSize: 22 }, app.font);
  drawPillButton(ctx, backBtn, '返回继续盲打', { primary: true, radius: 18, fontSize: 24 }, app.font);

  if (buttonsOut) {
    buttonsOut.closeBtn = closeBtn;
    buttonsOut.backBtn = backBtn;
    buttonsOut.clearBtn = clearBtn;
    buttonsOut.filterBtns = filterBtns;
    buttonsOut.sortBtn = sortBtn;
    buttonsOut.prevBtn = prevBtn;
    buttonsOut.nextBtn = nextBtn;
  }
}

export function handleLeaderboardTap(p, buttons, app) {
  if (!buttons || !p) return true;
  if (hitTest(buttons.closeBtn, p) || hitTest(buttons.backBtn, p)) {
    closeLeaderboard();
    return true;
  }
  if (buttons.filterBtns) {
    for (var i = 0; i < buttons.filterBtns.length; i++) {
      if (hitTest(buttons.filterBtns[i], p)) {
        game.lbFilter = buttons.filterBtns[i].id;
        game.lbPage = 0;
        game.lbClearConfirm = false;
        return true;
      }
    }
  }
  if (buttons.sortBtn && hitTest(buttons.sortBtn, p)) {
    game.lbSort = game.lbSort === 'time' ? 'acc' : 'time';
    game.lbPage = 0;
    game.lbClearConfirm = false;
    return true;
  }
  if (buttons.prevBtn && hitTest(buttons.prevBtn, p)) {
    game.lbPage = Math.max(0, game.lbPage - 1);
    return true;
  }
  if (buttons.nextBtn && hitTest(buttons.nextBtn, p)) {
    game.lbPage += 1;
    return true;
  }
  if (hitTest(buttons.clearBtn, p)) {
    if (!game.lbClearConfirm) {
      game.lbClearConfirm = true;
    } else {
      if (app && app.store) app.store.clearRecords();
      game.lbClearConfirm = false;
      game.lbPage = 0;
    }
    return true;
  }
  return true;
}
