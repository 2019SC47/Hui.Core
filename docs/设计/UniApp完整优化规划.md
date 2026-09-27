# UniApp 完整优化规划

> 状态：已完成最新文档、UniApp 当前源码、H5 对照实现与 Core 最新用户端契约审计，待实施。
>
> 范围：`PEMS/UniApp`。
>
> 本轮只确定优化方向和实施顺序，不修改 UniApp 源码。

## 1. 规划结论

UniApp 当前功能覆盖已经比 H5 更完整。

Social、群成员、论坛订阅、网盘、推荐流、会员商城、视频、播客等能力都已经落地。

现在最需要处理的不是继续堆页面，而是把“功能很多的开发项目”收成一个正式的小程序优先移动产品。

当前重点：

1. 建立真实 Core Host + 微信开发者工具 + 真机验证基线。
2. 把当前“博客 / 论坛 / 动态 / 消息 / 我的”的栏目型 TabBar 收成产品首页结构。
3. `pages/index/index` 仍是环境诊断页，应退出正式产品信息架构。
4. Disk 仍在使用旧的非分页 entries，需切正式分页端点。
5. 举报、账号安全、推荐行为埋点还没接。
6. Chat 新契约源码已经接入，下一步重点是真机和跨平台验证，不再重做架构。
7. 全局仍残留 `#fb7299` 的旧外部品牌来源说明。
8. OA / School 后续接入时再增加业务系统上下文，现在不重构社区。

实施顺序：

```text
真实小程序运行基线
  ↓
首页 / TabBar 产品化
  ↓
Disk / Security / Report / Recommend Events 收口
  ↓
Chat 与音视频真机验证
  ↓
品牌、视觉、包体与平台兼容收口
  ↓
再接 OA / School
```

不重写 UniApp。

不改成原生小程序。

不为了和 H5 一致而牺牲小程序交互。

## 2. 最新公共口径

发生冲突时按以下顺序判断：

1. 当前 Core Controller / DTO / Service。
2. `docs/设计/多业务系统与多客户端架构.md`。
3. H5 / UniApp / Core 最新 Agent 交流。
4. `docs/UI设计规范.md`。
5. UniApp 当前源码。
6. 旧开发路线和进度文档只作历史参考。

已经确认：

- UniApp 固定 `systemCode=uniapp`。
- `businessSystemCode` 表示业务系统。
- H5 / UniApp 的逻辑页面编码和 API 应保持一致。
- 当前不要求改造 community 页面为业务工作区。
- OA / School 接入时再增加 `currentBusinessSystem`。
- Game / Workflow 用户端本阶段不做。
- 第三方 / 微信登录继续后置，不作为本轮 P0。
- Chat 语音、撤回、群资料修改契约已存在。
- 当前 UniApp 源码已经开始消费这些新契约，旧进度里的“未消费”已过时。
- `PUT /api/v1/auth/password` 已存在。
- `POST /api/v1/auth/logout-all` 已存在。
- `GET /api/v1/recommend/home` 可匿名访问。
- 网盘已有正式分页端点。

## 3. 当前项目真实状态

### 3.1 技术底座

```text
UniApp
Vue 3
TypeScript
Pinia
SCSS
微信小程序优先
H5 构建保留
```

正式验证命令：

```text
npm run type-check
npm run build:h5
npm run build:mp-weixin
```

技术栈保持不变。

### 3.2 已完成主要能力

- Blog。
- Forum。
- Space 动态。
- Social 好友 / 申请 / 分组 / 黑名单。
- Chat 会话 / 群 / 聊天室 / 成员。
- 通知。
- Search。
- 推荐流。
- 我的点赞 / 收藏 / 历史 / 回复 / 草稿 / 收藏夹。
- CloudDisk。
- Member。
- Mall。
- Podcast。
- Video。
- 资料编辑。

这是一个功能成熟项目，不做框架级重构。

### 3.3 当前 TabBar 不够产品化

现在是：

```text
博客
论坛
动态
消息
我的
```

这个结构适合“模块展示”，不适合作为最终产品入口。

Blog 被提升成整个产品第一入口，而推荐、视频、播客、商城被放在二级页。

### 3.4 环境诊断页仍在正式页面集

`pages/index/index.vue` 当前展示环境、API URL、平台、Health 和登录状态。

这是开发工具，不应出现在正式用户信息架构中。

### 3.5 Chat 当前源码已接新契约

当前已经存在：

```text
sendVoice
recallMessage
批量邀请成员
移除成员
本人昵称
退群
群名 / 群头像更新
```

因此本轮 Chat 重点是真机验证，不再重复补 API。

### 3.6 Disk 仍有旧不分页入口

功能很多，但主列表仍依赖旧 `entries`。

大目录继续不分页是实际性能问题，应切正式分页端点。

### 3.7 视觉仍有历史品牌语义

`uni.scss` 和 TabBar 仍围绕 `#fb7299`。

色值可以保留，但定义要改成 PEMS 移动主题，不再引用外部产品品牌来源。

## 4. 最高优先级问题

### 4.1 🔴 建立真正的小程序运行基线

过去已经跑过 type-check、H5 build、mp-weixin build 和 Mock。

但正式基线必须补：

```text
真实 Core Host
微信开发者工具
真机
```

第一批固定验证：

1. 账号密码登录。
2. Token Refresh。
3. request 合法域名。
4. uploadFile 合法域名。
5. downloadFile 合法域名。
6. 图片预览。
7. 文件打开。
8. 视频播放。
9. 后台音频。
10. 录音权限。
11. 安全区。
12. TabBar 角标。

不能再用“H5 编译成功”代表“小程序可用”。

### 4.2 🔴 正式综合首页

推荐最终 TabBar：

```text
首页
论坛
动态
消息
我的
```

“首页”直接基于现有 `discover` 推荐能力演进。

Blog 从 TabBar 第一入口退为首页频道。

原因很简单：Blog 是内容类型，不是整个产品。

### 4.3 🔴 环境诊断退出产品入口

`pages/index/index` 可以保留源码，但只作为开发页面。

推荐开发环境注册或正式构建隐藏入口。

不要在用户页暴露 API URL 和环境信息。

### 4.4 🔴 Disk 切分页

正式使用：

```text
GET /api/v1/disk/entries/page
```

至少带：

```text
pageIndex
pageSize
parentId
keyword
```

目录切换重置分页，触底加载下一页。

移动 / 重命名 / 删除后重载当前目录即可。

不要先上虚拟列表。

### 4.5 🔴 账号安全

新增：

```text
修改密码
下线其他设备
```

接口：

```text
PUT /api/v1/auth/password
POST /api/v1/auth/logout-all
```

不增加账号注销假入口。

### 4.6 🔴 举报入口

新增最小 Report API。

入口放内容详情“更多”菜单。

不要给每张卡片都放一个举报按钮。

### 4.7 🔴 推荐行为上报

现有推荐页已有 Home + Hide，还缺：

```text
POST /api/v1/recommend/events/batch
```

推荐页成为首页后，这项优先级上升。

## 5. 目标产品结构

### 5.1 TabBar

最终：

```text
首页
论坛
动态
消息
我的
```

不建议第一阶段就做 custom TabBar。

发布入口可以放首页快捷入口、动态页 FAB 或“我的创作”。

### 5.2 首页

首页保持轻：

```text
搜索
通知入口
频道：博客 / 视频 / 播客 / 商城
推荐信息流
```

不要做大 Hero。

匿名允许浏览。

登录后才开放“不感兴趣”等用户态动作。

### 5.3 Blog

Blog 所有页面和业务能力保留。

只是不再占 TabBar 第一格。

## 6. pages.json 收口

页面很多，但不需要引入路由生成器。

每个页面必须归类为：

```text
TabBar
正常 navigateTo
redirect / reLaunch
开发专用
```

没有真实入口的业务页要么补入口，要么删除。

`globalStyle.navigationBarTitleText` 也应从 `Hui` 改成正式产品名，具体名称跟总品牌统一，不由客户端自己发明。

TabBar 静态 PNG 继续保留，业务页面内图标继续使用 `common/iconfont`。

## 7. 推荐首页

现有 `pages/discover/index.vue` 是最佳演进基础。

不要另起第二套推荐组件。

需要补：

- 匿名首屏。
- 搜索入口。
- 通知角标。
- 内容频道。
- 推荐理由。
- 不感兴趣。
- 推荐事件批量上报。

如果当前 discover 要求登录，改为“展示匿名，个性动作按需登录”。

## 8. Request / Token

`utils/request.ts` 当前基础设计合理：

- Token 提前刷新。
- Refresh 单飞。
- 401 重放一次。
- Query 自动剔除空参数。
- problem+json 解析。

不重写。

只增加明确的 silent 场景，例如视频进度和推荐事件。

退出继续用 logout，安全页新增 logout-all。

## 9. Chat

Chat 架构不再扩。

重点验证：

### H5 构建

- SignalR 连接。
- MessageCreated。
- MessageRecalled。
- SessionChanged。
- 自动重连。
- 重连后重新入组。

### 微信小程序

当前保持 HTTP 刷新链路可接受。

不要为了形式一致强行把 SignalR SDK 塞进 mp-weixin。

### 语音

真机验证：

- RecorderManager 权限。
- 用户拒绝授权。
- 最短 / 最长时长。
- 上传失败。
- 后台切换。
- 播放与 Podcast 音频互斥。

### 撤回

验证本人、他人、2 分钟窗口、超时和状态同步。

## 10. Social

现有业务覆盖已经完整。

只做真机交互收口：

- 好友分组横滑。
- 未分组筛选。
- 好友申请反馈。
- 黑名单二次确认。
- 好友备注。
- 用户主页更多动作。

不要再新增一层 Social Store。

## 11. Forum

现有专区、版块、排序、精华、统计、订阅、收藏、发帖全部保留。

重点测：

- 长回复滚动。
- 回复输入区键盘顶起。
- iOS / 微信安全区。
- TabBar 调整后入口保持清晰。

## 12. Disk

分页是本轮唯一必须改的核心逻辑。

上传真机核对：文件选择、大小限制、Token Header、失败重试。

下载核对：临时文件生命周期、openDocument、previewImage 和文件名。

分享 URL 的绝对 / 相对差异沿用现有 Core 配置语义，不视为前端缺口。

## 13. 举报

增加一个薄 `api/report.ts` 和一个小举报弹层即可。

Blog / Forum / Space / Video 共用这一交互。

只抽真正重复部分，不建“内容操作框架”。

## 14. Security

建议新增：

```text
pages/mine/security
```

内容只有修改密码和下线其他设备。

第三方账号绑定暂不出现。

## 15. Recommend Events

首页正式使用推荐后，再增加一个普通队列模块：

```text
utils/recommend-events.ts
```

职责只有 push / batch / flush。

队列达到阈值、页面隐藏或定时时发送。

失败静默。

不要做离线埋点数据库。

## 16. Notification

当前通知中心已经完整。

继续使用未读 Summary、TabBar 角标、单条删除和清理已读。

首页增加通知入口后，不要在多个位置重复强提示同一未读数。

## 17. Blog 内容格式

H5 与 UniApp 当前存在正式语义差异：

```text
H5：纯文本
UniApp：自研 Markdown
```

必须先由 Core / 产品文档确定 Blog `content` 的格式。

在此之前：

- 不继续扩 Markdown 语法。
- 不加入 HTML。
- 不做富文本编辑器。

如果最终定 Markdown，再让 H5 实现同一子集。

## 18. Video

当前浏览侧完整。

创作端是否进入小程序不是 P0。

先保持浏览、收藏、我的、评论、弹幕和播放进度。

小程序大视频投稿等真实需求确认后再做。

## 19. Podcast

浏览 / 订阅 / 播放保留。

重点真机测 BackgroundAudioManager、锁屏、切后台、网络中断恢复，以及与 Chat 语音互斥。

创作端继续后置。

## 20. Member / Mall

业务已完整，不重做。

真机验证：

- 余额支付。
- 普通订单。
- 预售定金。
- 尾款窗口。
- 订单超时刷新。
- 地址输入与键盘。

Mall 是否以后成为独立业务工作区，等移动端业务系统切换真正开发时再定。

## 21. 图标

UniApp 当前做法正确：

```text
common/iconfont
→ scripts/sync-iconfont.mjs
→ src/styles/iconfont.scss
```

继续保持唯一业务图标源。

TabBar 静态图单独维护，因为原生 TabBar 有资源格式要求。

## 22. 视觉收口

删除“对齐 Bilibili 粉”等外部品牌语义。

主色归属 PEMS 移动主题。

保留现有移动规则：

- 通栏列表。
- hairline。
- 少阴影。
- 4～8px 圆角。
- 约 88rpx 热区。
- 单主色。

不要大渐变 Hero、玻璃效果、多色运营看板和卡片套卡片。

H5 与小程序不要求像素完全一致，只要求信息层级和业务状态一致。

## 23. 包体与性能

先测当前主包和总包。

只有接近微信限制时，再按真实模块分包，例如 Mall、Disk、Video / Podcast。

不要提前做复杂分包。

长列表优先服务端分页，真机仍卡再评估虚拟列表。

## 24. 小程序平台检查

正式发布前固定检查：

```text
request 合法域名
uploadFile 合法域名
downloadFile 合法域名
HTTPS
隐私协议
录音权限说明
相册 / 文件选择权限
视频播放策略
后台音频能力
分享路径
页面栈深度
TabBar 角标
安全区
```

这些是 UniApp 与 H5 最关键的差异之一。

## 25. Loading / Empty / Error

继续使用 `state-block`。

统一：

```text
首屏 → loading
无数据 → empty
失败 → error + retry
分页失败 → 行内 retry
主动操作失败 → toast
```

真机断网是必须测试场景。

接口失败不切假数据。

## 26. H5 与 UniApp 边界

共享：API、DTO、状态常量、内容类型、`bizType`、时间 / 数字格式口径、iconfont 源。

不共享：页面组件源码、Router / pages.json、TabBar、文件选择器、音频实现、视频实现、聊天输入交互。

不要创建跨端 UI 包。

## 27. OA / School 后续接入

当前不改 Community。

以后增加：

```text
systemCode=uniapp
businessSystemCode=community|mall|oa|school
```

只有用户真正拥有多个移动业务系统时才显示切换入口。

School 优先做课表、今日课程、考勤、考试、成绩、请假。

OA 优先做待办、日程、公告、会议、申请。

不是后台管理表格。

## 28. 页面分类

### 🔴 第一批重构 / 收口

- `pages.json` TabBar。
- `pages/discover/index.vue` 正式首页方向。
- `pages/index/index.vue` 环境诊断退出产品入口。
- Disk 列表分页。
- Security 页面。
- Report 接入。
- Recommend Events。
- 全局品牌语义。

### 🟡 中度优化 / 真机重点

- Chat Detail / Members / Settings。
- Notification。
- Mine。
- Blog Markdown 契约。
- Video。
- Podcast。

### 🟢 保留业务逻辑

- Social。
- Forum。
- Mall。
- Member。
- Search。
- 收藏夹 / 我的互动。
- Profile 编辑。

## 29. 实施顺序

### 阶段 0：真实平台基线

1. Core Host。
2. 真账号。
3. 微信开发者工具。
4. 开发版小程序。
5. 真机。
6. 登录 / Refresh / Upload / Download / Video / Audio / Recorder 最小链。

### 阶段 1：产品壳

1. 推荐页升级首页。
2. TabBar 改为 首页 / 论坛 / 动态 / 消息 / 我的。
3. Blog 移到首页频道。
4. 环境诊断页开发化。
5. PEMS 品牌语义收口。

### 阶段 2：真实缺口

1. Disk 分页。
2. Security。
3. Report。
4. Recommend Events。

### 阶段 3：真机质量

1. Chat 语音 / 撤回 / 群管理。
2. Podcast 后台音频。
3. Video 弹幕 / 续播。
4. Mall 支付链。
5. 文件上传下载。
6. 安全区 / 键盘 / 长列表。

### 阶段 4：新业务系统

OA / School 真正开工时再做业务系统上下文。

## 30. 第一批实际修改范围建议

第一批建议只改：

```text
src/pages.json
src/pages/discover/index.vue
src/pages/index/index.vue
src/pages/blog/index.vue      只处理从 TabBar 退为频道后的导航适配
src/pages/mine/mine.vue       入口轻量调整
src/uni.scss                  品牌语义收口
src/config/index.ts           按需补 events/security/report 路径
```

以及首页所需少量组件。

第一批不改 Chat 大逻辑、Social、Mall、Video 内核和 Podcast 内核。

先把移动产品入口做好。

## 31. 页面验收标准

每页至少回答：

1. 页面解决什么问题？
2. 调哪个真实 Core API？
3. 是否需要登录？
4. Loading 是什么？
5. Empty 是什么？
6. Error 能否重试？
7. 写操作是否真实落后端？
8. 是否仍依赖 Mock fallback？
9. 点击区域是否至少约 88rpx？
10. iPhone 安全区是否正确？
11. Android / iOS / 微信差异是否可接受？
12. 键盘弹起是否遮住主操作？
13. 下拉刷新与触底是否重复请求？
14. 页面返回栈是否正确？
15. 小程序真机是否实际打开过？
16. 是否残留调试环境信息和其他品牌文案？

## 32. 明确不做

- 不重写成原生小程序。
- 不切 React / Taro。
- 不创建 H5 / UniApp 共用 UI 包。
- 不为统一视觉自定义整套组件库。
- 不提前做 custom TabBar。
- 不强行给小程序接 SignalR。
- 不做 Game 用户端。
- 不做 Workflow 用户端。
- 不提前铺 OA / School 页面。
- 不推进第三方 / 微信登录，除非 Core 重新排期。
- 不为 Video / Podcast 对称而强做创作端。
- 不给接口失败做假数据回退。

## 33. 最终目标

优化后的 UniApp 应该是：

```text
微信小程序优先、同时保留 H5 构建的 PEMS 移动客户端
```

它应当有清晰的综合首页，而不是从“博客模块”开始。

社区、论坛、聊天、会员、商城、视频、播客、网盘都使用真实 Core 数据。

H5 与小程序可以有不同交互，但业务状态、页面语义和接口保持一致。

后续 OA / School 接入时，只扩展业务系统上下文和对应移动首页，不重建底层移动框架。

