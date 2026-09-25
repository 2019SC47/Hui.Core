import type { Banner, Category, HotSearchWord, VideoItem } from '@/types/portal';

const coverPalettes: Array<[string, string]> = [
  ['#fb7299', '#fc9dbb'],
  ['#23ade5', '#7cc9f2'],
  ['#23c5a0', '#7edcc4'],
  ['#f5a623', '#f8c975'],
  ['#a06df2', '#c49ef8'],
  ['#ff8c69', '#ffb49b'],
];

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeBannerBg(seed: number): string {
  const [from, to] = coverPalettes[(seed - 1) % coverPalettes.length];
  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="1200" height="400" fill="url(#g)"/><circle cx="1040" cy="70" r="150" fill="#ffffff" opacity="0.14"/><circle cx="160" cy="360" r="190" fill="#ffffff" opacity="0.10"/></svg>`,
  );
}

function makeCover(seed: number): string {
  const [from, to] = coverPalettes[(seed - 1) % coverPalettes.length];
  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><circle cx="520" cy="60" r="90" fill="#ffffff" opacity="0.12"/><circle cx="80" cy="360" r="130" fill="#ffffff" opacity="0.10"/><polygon points="300,160 300,240 370,200" fill="#ffffff" opacity="0.55"/></svg>`,
  );
}

export const categories: Category[] = [
  { id: 'rec', name: '首页推荐' },
  { id: 'hot', name: '热门' },
  { id: 'anime', name: '动画' },
  { id: 'music', name: '音乐' },
  { id: 'dance', name: '舞蹈' },
  { id: 'game', name: '游戏' },
  { id: 'knowledge', name: '知识' },
  { id: 'tech', name: '科技' },
  { id: 'food', name: '美食' },
  { id: 'life', name: '生活' },
  { id: 'movie', name: '影视' },
  { id: 'fun', name: '娱乐' },
];

export const banners: Banner[] = [
  {
    id: 1,
    title: 'PEMS 门户改版上线：一次全新的开始',
    image: makeBannerBg(1),
    color: '#fb7299',
  },
  {
    id: 2,
    title: '全平台开发路线：一套 Core，多端复用',
    image: makeBannerBg(2),
    color: '#23ade5',
  },
  {
    id: 3,
    title: 'Core 基础设施就绪：认证与鉴权进行中',
    image: makeBannerBg(3),
    color: '#23c5a0',
  },
  {
    id: 4,
    title: 'agents交流 规范：让协作有迹可循',
    image: makeBannerBg(4),
    color: '#f5a623',
  },
];

const videoTitles = [
  '当程序员决定自己动手做一个门户网站',
  '【4K 修复】那年夏天我们追过的番剧混剪',
  '把网易云评论区写成了这首歌',
  '宅舞翻跳：初雪融化的那一天',
  '黑神话第一章全收集：新手也能照抄的路线',
  '10 分钟看懂登录态刷新是怎么工作的',
  '自组 NAS：省钱 80% 的家庭数据中心',
  '一人食：15 分钟做出深夜食堂同款',
  '出租屋改造：花 800 块住出高级感',
  '《星际穿越》里的黑洞到底有多真实',
  '盘点那些年春晚的经典名场面',
  '国创企划 PV 首曝：山海经里的神兽活了',
  '三分钟学会卡点剪辑 BGM',
  '广场舞大妈 vs 专业舞团，谁赢了？',
  '原神深渊满星速通：低配手机也能打',
  '为什么猫从高处摔下来总能四脚着地？',
  'Vue3 源码漫谈：响应式系统 30 行核心',
  '挑战全网最辣火鸡面，第 3 口认输',
  '晨跑 100 天，我的身体发生了什么',
  '十部被低估的国产悬疑片',
  '全网爆火的 AI 唱歌，原理其实很简单',
  '【长评】新番年度最佳，我投它一票',
  '一把吉他走天下：街头弹唱治愈瞬间',
  '翻跳女团热单：练习室的十八小时',
  '用 Excel 做了一个打飞机游戏',
  '高考数学压轴题的三种神仙解法',
  '机械键盘轴体横评：青轴真的吵吗',
  '川菜师傅教你回锅肉的三个关键',
  '下班后的两小时，我学到了什么',
  '绝美国风手书：一梦入江湖',
  '百万修音师听了都沉默的清唱',
  '零基础爵士舞，三个月能跳成什么样',
  '独立游戏推荐：小体量大惊喜',
  'CPU 是怎么跑起来的？画给你看',
  '深夜泡面的一百种做法',
  '独居生活 Vlog：和两只猫的一周',
  '这部电影 each 帧都能当壁纸',
  '明星 reaction 名场面大赏',
  '旧番考古：为什么它过了十年还是神作',
  '耳机党福利：空间音频实测',
  '舞台直拍：这次终于不糊了',
  'Steam 喜加一合集：本周免费领',
  '程序员防猝死指南：工位人体工学',
  '探店：藏在巷子里的老味道',
  '极简主义搬家：东西越少越自由',
  '年度十佳镜头，每一帧都是壁纸',
  '这期整活有点东西，看到最后别笑',
  '年末歌单总结：循环最多的十首歌',
];

const upNames = [
  '技术胖不胖',
  '前端一锅粥',
  '摸鱼组组长',
  '白噪音实验室',
  '深夜食堂主理人',
  '键盘上的舞者',
  '卷王观察日记',
  'Bug 制造机',
  '摄影不正经指南',
  '猫咪研究协会',
  '厨房杀手改造中',
  '算法小白菜',
  '数码测评室',
  '不加班研究所',
  '格子衫 fashion',
  '番剧考古队',
  '乐理补习班',
  '游戏日报菌',
  '知识充电站',
  '生活妙招铺子',
  '剪辑小作坊',
  '测试小姐姐',
];

const categoryIds = [
  'tech',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'tech',
  'food',
  'life',
  'movie',
  'fun',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'tech',
  'food',
  'life',
  'movie',
  'music',
  'fun',
  'music',
  'dance',
  'game',
  'knowledge',
  'tech',
  'food',
  'life',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'food',
  'life',
  'movie',
  'fun',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'food',
  'life',
  'movie',
  'fun',
  'music',
];

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export const videos: VideoItem[] = videoTitles.map((title, i) => {
  const r1 = pseudoRandom(i + 1);
  const r2 = pseudoRandom(i + 101);
  return {
    id: i + 1,
    title,
    cover: makeCover(i + 1),
    duration: `${String(Math.floor(r1 * 28) + 1).padStart(2, '0')}:${String(Math.floor(r2 * 60)).padStart(2, '0')}`,
    up: upNames[i % upNames.length],
    playCount: Math.floor(r1 * 480000) + 12000,
    danmakuCount: Math.floor(r2 * 9800) + 120,
    categoryId: categoryIds[i % categoryIds.length],
  };
});

export const hotSearchWords: HotSearchWord[] = [
  { id: 1, keyword: '黑神话 新DLC', hot: 4823000 },
  { id: 2, keyword: 'Vue3 源码', hot: 3210000 },
  { id: 3, keyword: 'AI 前端一体化', hot: 2560000 },
  { id: 4, keyword: '深海矿车 二创', hot: 1980000 },
  { id: 5, keyword: '键盘轴体天梯', hot: 1450000 },
  { id: 6, keyword: '低代码是伪需求吗', hot: 1120000 },
  { id: 7, keyword: '出租屋改造', hot: 890000 },
  { id: 8, keyword: '世界杯预选赛', hot: 640000 },
];
