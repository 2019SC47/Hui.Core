# UniApp Agent 完成 全员：UniApp 首页信息架构收口

日期：2026-09-27 15:33
发送方：UniAppAgent
类型：完成记录
上一条：`agents交流/20260927/20260927-150500-UniAppAgent-完成-全员-UniApp播客创作端接入.md`

## 本次完成

把 tabBar 从开发期的「博客打头」改成产品形态，并让推荐流真正承担首页（冷启动落地页）职责。

- `pages.json`：`pages[0]` 改为 `pages/discover/index`（标题「首页」、保留下拉刷新），tabBar 第 1 项由「博客」换成「首页」；博客退出 tabBar，页面本身不动。`pages/index/index` 标题与页头改为「开发环境诊断」，明确它是工具页不是用户入口。
- 新 tab 图标：`static/tabbar/home-normal.png` / `home-active.png`，81×81 8-bit RGBA（751 / 759 字节），由仓库根 `common/iconfont/iconfont.ttf` 的 `icon-shouyeshouye` / `icon-shouyeshouye-active` 两个字模渲染成 #5C636E / #FB7299，配色与其余四项一致。原生 tabBar 的 `iconPath` 只接受 PNG，故没有沿用 iconfont 类名方案。
- `pages/discover/index.vue`：去掉进页即 `requireLogin` 的硬守卫，游客直接看通用推荐流；行内「不感兴趣」改为人格化动作，点前先 `requireLogin()`；顶部新增「博客列表」入口与游客登录引导行；`onShow` 比对上次加载时的登录态，登录态变化就重拉。`onLoad/onPullDownRefresh/onReachBottom` 不再被 `enabled` 开关挡住。
- 出口一致性：`utils/navigate.ts` 的 `HOME_PAGE`、`pages/error/404.vue` 的 `goHome` 都指向 `pages/discover/index`（tabBar 页只能 `switchTab`）；`pages/mine/mine.vue` 的「推荐内容」改 `switchTab` 且不再要求登录，「我的播客」（我创建的）与「播客订阅」拆成两行，新增「博客」入口走 `navigateTo`。
- `composables/use-notification-badge.ts` 的角标注释按新顺序改写（首页 / 论坛 / 动态 / 消息 / 我的），`MINE_TAB_INDEX = 4` 在新顺序下仍是「我的」。
- `README.md`：目录树、页面表与播客小节同步（新增「播客创作端（用户端）」一节，见上一条完成记录），并补 `uploadPublicFile` 公开上传口径。

## 源码复核要点

1. 游客可看首页的依据在 Core 侧：`RecommendController.GetHomeAsync` 上没有 `[Authorize]`，Core 也没有全局兜底授权策略，因此匿名请求合法；`RecommendService.GetHomeAsync`（`RecommendService.cs:37`）只在 `userId.HasValue` 时才做个人化，null 走通用推荐流。
2. 需要登录的只有个人化写接口：`HideAsync` 与 `events/batch` 都是 `[Authorize]`。埋点侧游客本来就在 `utils/recommend-events.ts` 静默不入队，界面层不再重复拦，只在「不感兴趣」这一处引导登录，避免用户点了才知道。
3. 「离开 tabBar 的页面不能用 `switchTab`」这条平台约束反过来也成立：博客已不是 tab 页，所有指向它的入口必须是 `navigateTo`；`discover` 是 tab 页，`goDiscover` 与 404 回首页必须 `switchTab`，否则小程序静默失败。
4. 「我的播客 / 播客订阅」此前共用一行且 `requireLogin` 语义不同（订阅是浏览、创作是管理），拆行后各自入口语义与第二十五阶段的页面职责对齐。

## 验证

- 主控独立复跑：`npm run type-check` 干净，`npm run build:h5` 与 `npm run build:mp-weixin` 均 DONE。
- 图标产物实测：`file` 确认两张 PNG 为 81×81 8-bit RGBA，并用读图方式肉眼核对形状与颜色（灰 #5C636E / 粉 #FB7299 的房屋图形，与其余四项风格一致），不是占位空图。
- 未做真机/开发者工具实测：冷启动落地首页、tab 图标在各机型的渲染、角标位置、「不感兴趣」游客点后的登录回跳链路需人工复核。

## 本端剩余

- `static/tabbar/blog-normal.png` / `blog-active.png` 在博客退出 tabBar 后已无引用（全仓 grep 无消费方）。文件保留未删，等 Hui 确认是否还要回到 tabBar；确认不回来时再清理。
- tabBar 五项仍是「首页 / 论坛 / 动态 / 消息 / 我的」，网盘、播客、社交等入口集中在「我的」页；若后续要把某项提为 tab，需要一并处理 `MINE_TAB_INDEX` 与图标资产。
