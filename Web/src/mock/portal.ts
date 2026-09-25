import type {
  Banner,
  Category,
  ChannelEntry,
  HotSearchWord,
  LiveRoom,
  RankItem,
  VideoItem,
} from '@/types/portal';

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

// 分区顺序与名称对齐 bilibili 首页主导航（2025 版抓取）
export const categories: Category[] = [
  { id: 'rec', name: '首页' },
  { id: 'bangumi', name: '番剧' },
  { id: 'movie', name: '电影' },
  { id: 'guochuang', name: '国创' },
  { id: 'tv', name: '电视剧' },
  { id: 'variety', name: '综艺' },
  { id: 'documentary', name: '纪录片' },
  { id: 'anime', name: '动画' },
  { id: 'game', name: '游戏' },
  { id: 'ghost', name: '鬼畜' },
  { id: 'music', name: '音乐' },
  { id: 'dance', name: '舞蹈' },
  { id: 'cine', name: '影视' },
  { id: 'entertainment', name: '娱乐' },
  { id: 'knowledge', name: '知识' },
  { id: 'tech', name: '科技' },
  { id: 'digital', name: '数码' },
  { id: 'news', name: '资讯' },
  { id: 'food', name: '美食' },
  { id: 'skit', name: '小剧场' },
  { id: 'car', name: '汽车' },
  { id: 'fashion', name: '时尚' },
  { id: 'beauty', name: '美妆' },
  { id: 'sports', name: '体育' },
  { id: 'fitness', name: '运动' },
  { id: 'animal', name: '动物' },
  { id: 'vlog', name: 'vlog' },
  { id: 'paint', name: '绘画' },
  { id: 'ai', name: '人工智能' },
  { id: 'home', name: '家装房产' },
  { id: 'outdoor', name: '户外' },
  { id: 'trend', name: '潮流' },
  { id: 'fit', name: '健身' },
  { id: 'handmade', name: '手工' },
  { id: 'travel', name: '旅游出行' },
  { id: 'farm', name: '三农' },
  { id: 'parent', name: '亲子' },
  { id: 'health', name: '健康' },
  { id: 'emotion', name: '情感' },
  { id: 'hobby', name: '生活兴趣' },
  { id: 'lifeexp', name: '生活经验' },
  { id: 'charity', name: '公益' },
  { id: 'uhd', name: '超高清视频' },
  { id: 'podcast', name: '播客' },
];

// 截图分区导航的精选块阵（顺序与名称对齐截图）
export const zoneCategories: Category[] = [
  { id: 'bangumi', name: '番剧' },
  { id: 'guochuang', name: '国创' },
  { id: 'variety', name: '综艺' },
  { id: 'anime', name: '动画' },
  { id: 'ghost', name: '鬼畜' },
  { id: 'dance', name: '舞蹈' },
  { id: 'entertainment', name: '娱乐' },
  { id: 'tech', name: '科技数码' },
  { id: 'food', name: '美食' },
  { id: 'car', name: '汽车' },
  { id: 'sports', name: '体育运动' },
  { id: 'vlog', name: 'vlog' },
  { id: 'movie', name: '电影' },
  { id: 'tv', name: '电视剧' },
  { id: 'documentary', name: '纪录片' },
  { id: 'game', name: '游戏' },
  { id: 'music', name: '音乐' },
  { id: 'cine', name: '影视' },
  { id: 'knowledge', name: '知识' },
  { id: 'news', name: '资讯' },
  { id: 'skit', name: '小剧场' },
  { id: 'fashion', name: '时尚美妆' },
];

export const channelEntries: ChannelEntry[] = [
  { id: 'column', name: '专栏' },
  { id: 'live', name: '直播' },
  { id: 'activity', name: '活动' },
  { id: 'class', name: '课堂' },
  { id: 'community', name: '社区中心' },
  { id: 'songrank', name: '新歌热榜' },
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
  '这部电影每一帧都能当壁纸',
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

// categoryId 与 videoTitles 逐条对齐，保证标题语义与分区匹配
const categoryIds = [
  'tech',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'tech',
  'food',
  'hobby',
  'cine',
  'entertainment',
  'guochuang',
  'music',
  'dance',
  'game',
  'knowledge',
  'tech',
  'food',
  'fitness',
  'cine',
  'ai',
  'anime',
  'music',
  'dance',
  'game',
  'knowledge',
  'digital',
  'food',
  'hobby',
  'paint',
  'music',
  'dance',
  'game',
  'knowledge',
  'food',
  'vlog',
  'cine',
  'entertainment',
  'anime',
  'digital',
  'dance',
  'game',
  'health',
  'travel',
  'hobby',
  'cine',
  'ghost',
  'music',
];

const publishDates = [
  '昨天',
  '3小时前',
  '9月16日',
  '9月14日',
  '9月12日',
  '9月9日',
  '9月5日',
  '9月4日',
  '8月30日',
  '6月8日',
];

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export const videos: VideoItem[] = videoTitles.map((title, i) => {
  const r1 = pseudoRandom(i + 1);
  const r2 = pseudoRandom(i + 101);
  const playCount = Math.floor(r1 * 480000) + 12000;
  return {
    id: i + 1,
    title,
    cover: makeCover(i + 1),
    duration: `${String(Math.floor(r1 * 28) + 1).padStart(2, '0')}:${String(Math.floor(r2 * 60)).padStart(2, '0')}`,
    up: upNames[i % upNames.length],
    publishDate: publishDates[Math.floor(pseudoRandom(i + 301) * publishDates.length)],
    playCount,
    danmakuCount: Math.floor(r2 * 9800) + 120,
    likeCount: Math.floor(playCount * (0.01 + r2 * 0.07)),
    categoryId: categoryIds[i % categoryIds.length],
  };
});

export const rankList: RankItem[] = [
  { id: 1, title: '全网最全的 Vue3 组合式 API 速查表', heat: 9856000 },
  { id: 2, title: '花了 30 天，我用 Rust 重写了博客后端', heat: 7420000 },
  { id: 3, title: '当大学食堂开始上 AI 配菜系统', heat: 6890000 },
  { id: 4, title: '2026 年了，还有人在用 jQuery 吗？', heat: 5230000 },
  { id: 5, title: '实测 5 款开源键盘固件，最后一个封神', heat: 4760000 },
  { id: 6, title: '为什么你的 NAS 总在半夜满载？', heat: 3980000 },
];

export const liveRooms: LiveRoom[] = [
  {
    id: 1,
    title: '【陪聊】代码写不动了？进来聊聊天续命',
    anchor: '不加班研究所',
    viewers: 8243,
    cover: makeCover(101),
  },
  {
    id: 2,
    title: '手冲咖啡入门：从一颗豆子到一个杯子',
    anchor: '深夜食堂主理人',
    viewers: 5127,
    cover: makeCover(102),
  },
  {
    id: 3,
    title: '周末通宵局：黑神话全流程挑战',
    anchor: '游戏日报菌',
    viewers: 12680,
    cover: makeCover(103),
  },
];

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
