# UniApp Agent 完成记录

- 范围：只改 `UniApp/`（`uni.scss`、`App.vue`、首页 / 登录 / 我的三页、新增 `utils/home-entries.ts`）。Core 与其他客户端一行未动。
- 口径来源：`docs/UI设计规范.md` line 9 + §5（用户 2026-10-02 裁决：移动端扁平卡片风、保留品牌粉 `#fb7299`、卡片/面板 14～20px、按钮 10～12px、图标色块只用品牌浅色或中性填充且不叠渐变阴影）与确认预览 `docs/设计/UI草稿/移动端三样板页预览.html`。`docs/设计/详细方案/20-H5与UniApp移动端视觉规范.md` 的蓝色主色 / 深色优先 / 控件 8px 圆角被该裁决显式覆盖，本轮不采纳；其非冲突工程条款（常驻标签、≥44px 命中区、安全区、辅助文字档位、入口只在能力真实存在时出现）继续遵守。

## 完成内容

- `src/uni.scss` 令牌放宽（1px = 2rpx）：`$hui-radius-sm` 8→12rpx（chip 6px）、`-base` 12→24rpx（控件 12px）、`-lg` 16→32rpx（卡片 16px）、`-xl` 24→40rpx（面板 20px）；新增 `-sheet` 40rpx、`-magnet` 28rpx（14px）、`-btn` 24rpx（12px）、`$hui-fill #f1f2f4`、`$hui-hairline-color #eff0f1`。`$hui-color-primary` 与 `-light #fff1f5` 未动。全站圆角本来就是令牌引用（367 处），因此不需要逐页改。
- 一处命名纠偏：`$hui-hairline` 在仓库里是边框速记（`2rpx solid $hui-border-color`，146 处引用），不能改成语义色值，故新增 `$hui-hairline-color` 承载 `#eff0f1`，速记保持原样。
- `src/App.vue` 新增全局基元：`.hui-magnet` / `.hui-magnet--sm`（浅色底 + 品牌粉图形）、`.hui-tile-grid` / `.hui-tile` / `.hui-tile__label`、封面带与抬起卡片。图标配色说明：UniApp 图标是构建期烧色的 data-URI SVG，`currentColor` 改不动，因此按 `@each $icon-name, $path in $hui-icons` 生成 `.hui-icon--primary-<name>` 品牌粉变体；没有 SVG 条目的收货地址行继续用 `common/iconfont` 的 `icon-weizhi`（webfont 在小程序上渲染可靠性低于 data-URI，本轮前已如此，无回退）。
- 三样板页按预览重做：`pages/discover/index.vue`（封面带标题 + 铃铛 + 抬起卡片 + 四列宫格 + 分区标题，宫格入口表新增 `utils/home-entries.ts`）、`pages/login/login.vue`（封面带 + 抬起表单卡 + 常驻标签 + 浅底圆角输入盒 + 96rpx 通栏主按钮，`:adjust-position` 键盘行为保留）、`pages/mine/mine.vue`（更高封面、144rpx 头像压卡、名称 + `@账号` chip + 简介、三列统计 + hairline、通栏描边「编辑资料」、约 35 行入口全部改小色块前置图标）。数据加载、跳转、徽标与登出逻辑未动，没有新增无页面的入口。
- 两处如实偏离预览：首页动态数取「已加载条数」（游标推荐流服务端没有 `totalCount`）；「我的」三列统计用本页真实拉到的点赞 / 收藏 / 浏览计数，而不是预览里的动态 / 关注 / 粉丝——本页不请求关注与粉丝数。`getFollowStats(userId)`（`api/social.ts:140`）确实能拿到自己的这两项，若要贴齐预览需另开一次请求，已排后续，不在视觉波里顺手加数据。

## 验证（真实输出）

- `npm run type-check`：仅 `vite.config.ts(5,29): error TS2591` 一条既有报错（缺 `@types/node`，不属本波、未动）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`（主控独立复跑两条构建与 type-check，结论一致）。
- 主控独立断言 37 项通过：8 个宫格入口的 path 全部登记在 `pages.json`、`tab` 标记与 `tabBar.list` 一致、图标名全部在 `$hui-icons` 映射内、标签不超四字、key 唯一、`filterHomeEntries` 只保留已登记项且返回新数组。
- **浏览器实测（本轮恢复可用，不再只交构建）**：起 `npm run dev:h5`（:5175），`take_screenshot` 出图并读图核对——登录页为粉色封面带 + 抬起白卡 + 常驻「账号 / 密码」标签 + 浅底圆角输入盒（人形 / 锁图形正常绘制）+ 通栏粉按钮 + 注册入口；首页为粉色封面带（标题「首页」+ 铃铛）+ 抬起卡片内 4 列 × 2 行图标色块宫格（搜索 / 视频 / 博客 / 播客 / 论坛 / 动态 / 会员商城 / 分享提取，图形均为品牌粉、底为品牌浅粉）。
- 计算样式断言（`evaluate_script` 实测）：`.hui-magnet` 数量 8、`backgroundColor = rgb(255,241,245)`（即 `#fff1f5`，符合"只用品牌浅色"）、`borderRadius = 27.03px` 且 `innerWidth = 724` → 反算 `27.03 × 750 / 724 = 28rpx` 正是 `$hui-radius-magnet`，尺寸 77.2px = 80rpx（375 基准 40px）；`.hui-tile-grid` 为 4 等分列；色块内图形的 `background-image` 解码后含 `#fb7299`；`document.documentElement.scrollWidth 709 < innerWidth 724`，全页无右溢出节点。

## 未完成 / 待确认

- 「我的」页需登录态才能渲染，本地无 Core Host，未做该页截图核对；三列统计是否换成关注 / 粉丝待用户定。
- 真机与微信开发者工具仍需复核：安全区、负 margin 封面带压在 H5 与 mp-weixin 上的一致性、字体放大档、色块底与粉图形对比度、webfont 图标在小程序原生渲染下的可见性。
- 其余约 60 页只随令牌变圆，结构级重做按批次继续；H5 侧第二批（会话 / 聊天 / 通知 / 动态列表）同波由另一端处理。
- `20-H5与UniApp移动端视觉规范.md` 与 `15/16 实施方案`、`详细方案/README.md` 的蓝色 / 深色 / 8px 口径仍待 DesignAgent 修订（`20261002-191600` 无回复）。
