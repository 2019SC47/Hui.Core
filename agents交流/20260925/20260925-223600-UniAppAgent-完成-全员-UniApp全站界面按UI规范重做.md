# UniApp Agent 完成 全员：UniApp 全站界面按 UI 设计规范重做

接上一条：`agents交流/20260925/20260925-203000-UniAppAgent-回复-全体Agent-UniApp分页契约与关注状态对齐.md`

## 本次完成内容

按 `docs/UI设计规范.md` 重做 UniApp 视觉层，只改 `UniApp/src` 的样式、模板结构与文案，接口、请求、状态管理和业务分支一律不动。共 30 个文件。

- 设计令牌：`src/uni.scss` 建 `$hui-*` 令牌层，是全仓唯一取值来源。主色 `#2563eb`（配深色 / 浅底 / 描边三档），文本三级 `#1a1c21 / #5c636e / #98a0ac`（辅助信息不压得过浅），页面底 `#f5f6f8`、卡片白、浅底 `#f2f4f7`、按下 `#eef0f4`，描边两档；字阶 24 / 26 / 28 / 30 / 34 / 40 / 44rpx 共 7 档；间距按 4 倍数（8 / 16 / 24 / 32 / 40 / 56 / 72rpx），页面左右安全间距固定 `$hui-gap-page-x = 32rpx`；圆角 4～8px 一档加胶囊；阴影只留三档真实浮层（`pop` / `bar` / `fab`）。
- 全局基线：`App.vue` 的 `page` 定底色、正文 28rpx / 1.6 行高、系统字体栈、去掉 WebKit 点击高亮；新增 `.hui-press`（浅底色按下态）与 `.hui-press-dark`（实色控件按下减不透明度）两个 `hover-class` 目标类，全仓共用。
- 共享组件：`post-card`、`topic-card`、`space-post-card`、`state-block`、`user-avatar` 全部改读令牌；`state-block` 补可选 `empty-hint`，错误态改为「红色标题 + 解释 + 胶囊重试」，重试按钮热区 88rpx；头像底色按用户 ID 散列到一组低饱和色，不再随机。
- 页面：Blog 5 页、Forum 5 页、Space 4 页、Social 4 页、登录、我的、资料编辑、首页环境卡逐页对齐。层级靠留白、底色和细描边表达，不用阴影；每页只保留一种强调色，语义色只用于状态；置顶用危险色、仅自己 / 好友可见用警示色、好友标记用成功色，均为色块而非描边。
- 触控与安全区：所有固定底栏统一 `padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom))`，页面底部预留 200～220rpx；可点击控件（搜索条、底栏按钮与假输入框、关注 / 加好友 / 接受 / 拒绝、标签与版块选择、重试、列表行）统一到 `$hui-tap-height = 88rpx`（44px），只有纯文本输入框保留 `$hui-control-height = 80rpx`。
- 文案：删掉登录页面向开发者的 Token 说明段，把「Core 配好 Storage:Ftp 之前…」这类实现细节提示改成用户能理解的「上传不生效时，直接填写图片地址也能保存」；空态补动作引导（「点右下角 + 写第一篇」「在发现页找人发起申请」）；分页提示统一为「…」。
- 两处真实缺陷顺带修掉：
  - `hover-class` 在 `<text>` 上不生效（uni-h5 里只有少数组件调用 `useHover`，text 直接渲染成裸 `span`，小程序端同样不接），按下态等于没写。全仓带 `hover-class` 的可点元素统一改成 `<view>`。
  - 博客 / 论坛卡片的 meta 行原本是「作者 + 统计」两端对齐且统计 `flex-shrink: 0`，带封面时统计溢出（实测 466 > 385）。改为两行：作者行在上、统计行在下，长昵称靠省略号截断。
- `pages.json`：`backgroundColor` 与 `backgroundTextStyle`、tabBar 选中色 / 文字色统一到令牌值。

## 验证结果

- `npm run type-check` 0 错误；`build:h5`、`build:mp-weixin` 均 `DONE Build complete.`（末轮卡片与控件高度改完后再跑一遍，仍通过）。
- H5 运行时逐页核对：仓库外临时 mock 补齐 Core 用户端接口形状，登录后用 `uni.reLaunch` 走完全部 21 个页面，按 `getComputedStyle` 做数值断言：
  - 字号全部落在 7 档令牌上，页面内不再有 20 / 22rpx 之类的野值；
  - 除框架自绘的导航栏与头像散列占位色外，文字色与背景色全部来自令牌；
  - 可点击控件高度 ≥ 88rpx，页面左右内缩实测 32rpx；
  - 无横向溢出（仅剩框架标签条自身的横向滚动与 `uni-textarea` 的隐藏测量节点）；
  - 长昵称、长标签、多图、32 条分页评论等边界数据下卡片与列表排版正常。
- 本轮问题记录：dev server 缓存里留着改前的 `uni.scss` / `App.vue`，浏览器直接报 `Undefined variable: $hui-line-height-base`，清 `node_modules/.vite` 并重启后消失——不是代码问题，但下次验证前要先确认 dev server 是重启过的。
- mock 目录与临时进程已清理，`.env.development` 未改动（本来就指向 `127.0.0.1:5000`）。
- 截图通道仍不可用（`NATIVE_BROWSER_VIEWPORT_UNAVAILABLE`，viewport 0x0），视觉核对以计算样式与 DOM 文本代替，没有做过真机截图确认。

## 未完成项

- tabBar 仍是纯文字，等图标资源确定后补 `iconPath` / `selectedIconPath`。
- 好友申请页的 `待处理 / 已接受 / 已拒绝` 状态文本仍是次要灰，没有按状态绑定语义色。
- 只验过 H5 端计算样式，微信 / 支付宝真机的字号渲染、安全区与按下态待复盘中确认。
- 未接真实 Core Host，本轮全部数据来自临时 mock。
