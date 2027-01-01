export type KeyboardMode = '26' | '9';
export type HitKind = 'perfect' | 'near' | 'miss';
export type ThemeId = 'ivory' | 'violet' | 'glacier';
export type SoundId = 'mahjong' | 'blue' | 'brown';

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

export interface ScoreRecord {
  id: string;
  mode: KeyboardMode;
  accuracy: number;
  durationSec: number;
  kps: number;
  score: number;
  grade: string;
  packLabel: string;
  dateText: string;
}

export const ROUND_SIZE = 15;

export const THEMES: Array<{ id: ThemeId; label: string; isDark: boolean }> = [
  { id: 'ivory', label: '象牙白', isDark: false },
  { id: 'violet', label: '星夜紫', isDark: true },
  { id: 'glacier', label: '冰川蓝', isDark: true }
];

export const SOUNDS: Array<{ id: SoundId; label: string }> = [
  { id: 'mahjong', label: '麻将音' },
  { id: 'blue', label: '青轴脆响' },
  { id: 'brown', label: '茶轴轻敲' }
];

const POOL_DAILY: WordItem[] = [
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

const POOL_MOOD: WordItem[] = [
  { text: '晚风很温柔', pinyin: 'wanfenghenwenrou' },
  { text: '你在干嘛呢', pinyin: 'nizaiganmane' },
  { text: '记得按时吃饭', pinyin: 'jideanshichifan' },
  { text: '什么时候见面', pinyin: 'shenmeshihoujianmian' },
  { text: '一起看日落', pinyin: 'yiqikanriluo' },
  { text: '路过你的城市', pinyin: 'luguonidechengshi' },
  { text: '听见下雨声', pinyin: 'tingjianxiayusheng' },
  { text: '今晚月色真美', pinyin: 'jinwanyuesezhenmei' },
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
  { text: '下班了没呀', pinyin: 'xiabanlemeiya' },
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

const POOL_POEM: WordItem[] = [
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
  { text: '行稳致远', pinyin: 'xingwenzhiyuan' },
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

const POOL_TECH: WordItem[] = [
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
  { text: '满帧顺滑', pinyin: 'manzhenshunhua' },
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

const POOL_ALL: WordItem[] = [...POOL_DAILY, ...POOL_MOOD, ...POOL_POEM, ...POOL_TECH];

export const WORD_PACKS = [
  { id: 'mix', label: '随机混抽', words: POOL_ALL },
  { id: 'daily', label: '日常吐槽', words: POOL_DAILY },
  { id: 'mood', label: '温柔心事', words: POOL_MOOD },
  { id: 'poem', label: '诗词烟火', words: POOL_POEM },
  { id: 'tech', label: '极速手速', words: POOL_TECH }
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
  '1': { x: 0, y: 0 }, '2': { x: 1, y: 0 }, '3': { x: 2, y: 0 },
  '4': { x: 0, y: 1 }, '5': { x: 1, y: 1 }, '6': { x: 2, y: 1 },
  '7': { x: 0, y: 2 }, '8': { x: 1, y: 2 }, '9': { x: 2, y: 2 }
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

function mulberry32(seed: number) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWords(packIdx: number, seed?: number): WordItem[] {
  const pack = WORD_PACKS[packIdx] || WORD_PACKS[0];
  const arr = pack.words.slice();
  const rng = seed ? mulberry32(seed) : Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

export function computeCompositeScore(accuracy: number, kps: number): number {
  const acc = Math.max(0, Math.min(100, accuracy));
  const accPart = Math.round(acc * 100);
  const speedBonus = Math.round(5000 * Math.min(1, kps / 6) * Math.pow(acc / 100, 1.5));
  return accPart + speedBonus;
}

export function computeGrade(acc: number, kps: number): { grade: string; title: string } {
  if (acc >= 96 && kps >= 3.5) return { grade: 'SSS', title: '盲打宗师' };
  if (acc >= 90 && kps >= 2.5) return { grade: 'SS', title: '肌肉记忆天花板' };
  if (acc >= 82) return { grade: 'S', title: '精准键客' };
  if (acc >= 70) return { grade: 'A', title: '手感在线' };
  return { grade: 'B', title: '热身起步' };
}

export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}
