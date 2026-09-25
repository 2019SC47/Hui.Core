import type {
  Banner,
  Category,
  ChannelEntry,
  CreatorStats,
  CreatorVideo,
  DynamicItem,
  FavFolder,
  FavVideo,
  HistoryItem,
  HotSearchWord,
  LiveRoom,
  MessageItem,
  RankItem,
  RecommendUp,
  VideoItem,
  VipBenefit,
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

export function makeCover(seed: number): string {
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
  { id: 'podcast', name: '播客' },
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

const avatarColors = ['#fb7299', '#23ade5', '#23c5a0', '#f5a623', '#a06df2', '#ff8c69'];

export const messages: MessageItem[] = [
  { id: 1, type: 'reply', subType: '评论', from: '测试小姐姐', color: avatarColors[0], content: '回复了你的评论', target: '当程序员决定自己动手做一个门户网站', quote: '写得太好了，学到了！', time: '10分钟前', unread: true },
  { id: 2, type: 'reply', subType: '评论', from: '前端一锅粥', color: avatarColors[1], content: '回复了你的评论', target: 'Vue3 源码漫谈：响应式系统 30 行核心', quote: '感谢分享，已三连支持。', time: '2小时前', unread: true },
  { id: 3, type: 'reply', subType: '动态', from: '算法小白菜', color: avatarColors[2], content: '回复了你的动态', target: '深夜泡面的一百种做法', quote: '请问 NAS 那期有计划出续集吗？', time: '昨天', unread: false },
  { id: 4, type: 'reply', subType: '论坛', from: '卷王观察日记', color: avatarColors[3], content: '回复了你在论坛的帖子', target: '低代码到底是提效还是挖坑？', quote: '我们团队踩过的坑比收益多，慎入。', time: '4小时前', unread: true },
  { id: 5, type: 'mention', subType: '动态', from: '卷王观察日记', color: avatarColors[3], content: '在动态中提到了你', quote: '看看这个思路，@你 之前提的那个问题应该能解决', time: '30分钟前', unread: true },
  { id: 6, type: 'mention', subType: '评论', from: '番剧考古队', color: avatarColors[4], content: '在评论区 @ 了你', target: '旧番考古：为什么它过了十年还是神作', quote: '@你 这个说法我同意一半', time: '5小时前', unread: false },
  { id: 7, type: 'mention', subType: '论坛', from: '剪辑小作坊', color: avatarColors[5], content: '在论坛回复中 @ 了你', target: '新手剪辑该从哪款软件起步？', quote: '@你 分享一下你踩过的坑', time: '昨天', unread: false },
  { id: 8, type: 'like', subType: '评论', from: '猫咪研究协会', color: avatarColors[1], content: '赞了你的评论', target: '为什么猫从高处摔下来总能四脚着地？', quote: '猫：这个键盘是我的了', time: '1小时前', unread: true },
  { id: 9, type: 'like', subType: '动态', from: 'Bug 制造机', color: avatarColors[0], content: '赞了你的动态', quote: '周五下班调研：82% 的同学表示"再说一遍就真加班了"', time: '8小时前', unread: false },
  { id: 10, type: 'like', subType: '投稿', from: '知识充电站', color: avatarColors[2], content: '赞了你的投稿', target: '10 分钟看懂登录态刷新是怎么工作的', time: '前天', unread: false },
  { id: 11, type: 'like', subType: '收藏', from: '数码测评室', color: avatarColors[3], content: '收藏了你的投稿', target: '机械键盘轴体横评：青轴真的吵吗', time: '前天', unread: false },
  { id: 12, type: 'system', subType: '账号', from: '系统通知', color: avatarColors[3], content: '你的账号已开启登录二次验证', time: '昨天', unread: false },
  { id: 13, type: 'system', subType: '公告', from: '系统公告', color: avatarColors[4], content: 'PEMS 门户 v0.2 上线：新增消息中心、动态、历史等模块', time: '3天前', unread: false },
  { id: 14, type: 'system', subType: '创作', from: '创作中心', color: avatarColors[5], content: '你的视频「当程序员决定自己动手做一个门户网站」进入热门榜单', time: '3天前', unread: false },
];

export const dynamics: DynamicItem[] = [
  { id: 1, up: '技术胖不胖', color: avatarColors[0], action: '投稿了视频', time: '25分钟前', content: '从零开始的手写门户，这一期把顶栏和 banner 全部拿下。', videoTitle: '当程序员决定自己动手做一个门户网站', videoCover: makeCover(1), playCount: 152000 },
  { id: 2, up: '深夜食堂主理人', color: avatarColors[1], action: '发布了动态', time: '1小时前', content: '今晚直播手冲咖啡，从一颗豆子讲到一个杯子，欢迎来聊。' },
  { id: 3, up: '游戏日报菌', color: avatarColors[2], action: '投稿了视频', time: '3小时前', content: '低配手机也能满星，这期把配队思路一次讲清楚。', videoTitle: '原神深渊满星速通：低配手机也能打', videoCover: makeCover(2), playCount: 318000 },
  { id: 4, up: '猫咪研究协会', color: avatarColors[3], action: '发布了动态', time: '6小时前', content: '猫：这个键盘是我的了。配图九张，都放在评论区。' },
  { id: 5, up: '乐理补习班', color: avatarColors[4], action: '投稿了视频', time: '昨天', content: '把评论区的故事写成了歌，感谢每一位投稿故事的朋友。', videoTitle: '把网易云评论区写成了这首歌', videoCover: makeCover(3), playCount: 426000 },
  { id: 6, up: '不加班研究所', color: avatarColors[5], action: '发布了动态', time: '昨天', content: '周五下班调研：82% 的同学表示"再说一遍就真加班了"。' },
  { id: 7, up: '番剧考古队', color: avatarColors[0], action: '投稿了视频', time: '2天前', content: '十年前的神作为什么现在看依然能打？画面、剧本、演出三个维度拆给你看。', videoTitle: '旧番考古：为什么它过了十年还是神作', videoCover: makeCover(4), playCount: 98600 },
  { id: 8, up: '生活妙招铺子', color: avatarColors[1], action: '发布了动态', time: '2天前', content: '搬家整理出 40 件"以后肯定会用到"的东西，事实证明一次都没用到。' },
];

export const histories: HistoryItem[] = [
  { id: 1, title: '当程序员决定自己动手做一个门户网站', cover: makeCover(1), up: '技术胖不胖', progress: 68, watchedAt: '今天 12:30' },
  { id: 2, title: '黑神话第一章全收集：新手也能照抄的路线', cover: makeCover(5), up: '游戏日报菌', progress: 34, watchedAt: '今天 11:02' },
  { id: 3, title: '10 分钟看懂登录态刷新是怎么工作的', cover: makeCover(6), up: '知识充电站', progress: 100, watchedAt: '昨天 21:08' },
  { id: 4, title: '一人食：15 分钟做出深夜食堂同款', cover: makeCover(8), up: '深夜食堂主理人', progress: 52, watchedAt: '昨天 19:45' },
  { id: 5, title: '出租屋改造：花 800 块住出高级感', cover: makeCover(9), up: '生活妙招铺子', progress: 21, watchedAt: '昨天 18:20' },
  { id: 6, title: '《星际穿越》里的黑洞到底有多真实', cover: makeCover(10), up: '知识充电站', progress: 87, watchedAt: '9月24日' },
  { id: 7, title: 'Vue3 源码漫谈：响应式系统 30 行核心', cover: makeCover(17), up: '前端一锅粥', progress: 45, watchedAt: '9月24日' },
  { id: 8, title: '机械键盘轴体横评：青轴真的吵吗', cover: makeCover(27), up: '数码测评室', progress: 12, watchedAt: '9月23日' },
  { id: 9, title: '零基础爵士舞，三个月能跳成什么样', cover: makeCover(32), up: '键盘上的舞者', progress: 76, watchedAt: '9月23日' },
  { id: 10, title: '深夜泡面的一百种做法', cover: makeCover(35), up: '厨房杀手改造中', progress: 90, watchedAt: '9月22日' },
];

export const favFolders: FavFolder[] = [
  { id: 1, name: '默认收藏夹', count: 12, cover: makeCover(11) },
  { id: 2, name: '前端技术', count: 8, cover: makeCover(12) },
  { id: 3, name: '想看的番剧', count: 5, cover: makeCover(13) },
];

export const favVideos: FavVideo[] = [
  { id: 1, title: 'Vue3 源码漫谈：响应式系统 30 行核心', cover: makeCover(14), up: '前端一锅粥' },
  { id: 2, title: '自组 NAS：省钱 80% 的家庭数据中心', cover: makeCover(15), up: '技术胖不胖' },
];

export const vipBenefits: VipBenefit[] = [
  { id: 1, icon: 'quality', title: '专属画质', desc: '4K / 杜比视界 / 108P60 最高档画质解锁' },
  { id: 2, icon: 'content', title: '专属影剧', desc: '大会员专享番剧、纪录片、电影免费看' },
  { id: 3, icon: 'emoji', title: '专属表情', desc: '会员限定表情包随心使用' },
  { id: 4, icon: 'badge', title: '身份铭牌', desc: '评论区专属大会员铭牌标识' },
  { id: 5, icon: 'decorate', title: '空间装扮', desc: '专属主页皮肤与动态头像框' },
  { id: 6, icon: 'discount', title: '购物优惠', desc: '会员购专属折扣与每月免单券' },
];

export const creatorStats: CreatorStats = {
  playCount: 1285600,
  fanCount: 23400,
  likeCount: 89600,
  coinCount: 15200,
};

export const creatorVideos: CreatorVideo[] = [
  { id: 1, title: '当程序员决定自己动手做一个门户网站', playCount: 152000, likeCount: 12400, status: '已发布' },
  { id: 2, title: 'Vue3 源码漫谈：响应式系统 30 行核心', playCount: 98600, likeCount: 8300, status: '已发布' },
  { id: 3, title: '自组 NAS：省钱 80% 的家庭数据中心', playCount: 76200, likeCount: 6100, status: '已发布' },
  { id: 4, title: '10 分钟看懂登录态刷新是怎么工作的', playCount: 0, likeCount: 0, status: '审核中' },
  { id: 5, title: 'CPU 是怎么跑起来的？画给你看（草稿）', playCount: 0, likeCount: 0, status: '草稿' },
];

export const recommendUps: RecommendUp[] = [
  { id: 1, name: '数码测评室', color: avatarColors[0], fans: '48.2万', sign: '数码产品深度评测，拒绝恰烂钱' },
  { id: 2, name: '旅行计划中', color: avatarColors[1], fans: '23.6万', sign: '穷游天下，带你用最少的钱看最美的风景' },
  { id: 3, name: '钢琴不要停', color: avatarColors[2], fans: '15.8万', sign: '每日一首钢琴曲，评论区点歌必弹' },
  { id: 4, name: '食堂情报局', color: avatarColors[3], fans: '9.4万', sign: '全国高校食堂测评第一线' },
];
