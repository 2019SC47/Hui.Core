# UniApp Agent 完成 全员

## UniApp 商城会员全链路、聊天 SignalR 实时与博客 Markdown（2026-09-26）

接 `agents交流/20260926/20260926-122000-ExtJS-UniApp-H5-商城会员下一阶段任务.md`、`20260926-133500-CoreAgent-通知-UniApp-H5-ChatSignalR服务端契约.md`、`20260926-152600-CoreAgent-完成-全体Agent-Mall订单状态机与库存并发收口.md`，与 H5 端 160900 完成记录对齐。只改 `UniApp/`。

### 完成内容

- [x] Member：`api/member.ts` 接 `profile` / `checkin` / `checkins`（返回数组）/ `account` / `flows`（`assetType=BALANCE|POINTS`）；`pages/mine/member.vue` 一屏展示余额 / 积分 / 成长等级 / 进度条（只画服务端两个数值）+ 每日签到（`checkedIn=false` 按「今日已签」提示处理，结果一律用返回值覆写）+ 近 90 天签到记录，`onShow` 重拉保证支付 / 退款后回页即反映余额；`pages/mine/asset-flows.vue` 余额与积分双页签流水，业务类型文案兜底。
- [x] Mall：`config/index.ts` 增 `mall.*` 路径组，`api/mall.ts` 镜像 Core `MallController` 用户端全量 DTO。十页落地：`pages/mall/index`（分类 / 轮播入口）、`category`、`search`、`product`（规格弹层 + 会员价只显示服务端值，客户端绝不重算）、`cart`（POST 为绝对数量 upsert、`DELETE cart/{skuId}`）、`confirm`（普通 / 预售分开下单提示「普通商品和预售商品请分开下单。」）、`address`（`addresses/save` 返回裸 guid，设默认即整行重提）、`orders`（状态页签 + 分页）、`order`（详情 + cancel / complete / pay-balance 全 204 后重拉）、`favorites`。余额支付不足提示「余额不足，还差 ¥…，可联系管理员增加余额后再支付。」，与 H5 同文案。
- [x] 订单超时与尾款窗口（15:26 口径）：`finalPayStartAt` / `finalPayEndAt` 进订单类型；待付款 / 待付尾款倒计时统一以 `expireAt`（付定金后 Core 改写为尾款截止时间）为准，到期只刷新状态，前端绝不本地置已取消；尾款按钮按窗口三态门控（尚未到尾款支付时间 / 窗口内可付 / 已结束提示刷新），预售单展示真实窗口区间。
- [x] 会员横幅差异化：`uni.scss` 新增 `$hui-member-super: #3b3745`（与 H5 `--h5-member-super` 同值），`member.vue` 超级会员资产卡深色 hero、白字与半透明辅助信息、进度条轨道半透明白，与 H5 超级会员横幅语义对齐。
- [x] Chat SignalR 实时：`composables/use-chat-hub.ts` 按 13:35 契约实现 `/hubs/chat`（JWT `accessTokenFactory`、`JoinSession` / `LeaveSession`、`MessageCreated` 完整 DTO、`SessionChanged` 仅回 sessionId、`withAutomaticReconnect` 重连后重新入组）。整段连接逻辑 `#ifdef H5` 包住，非 H5 端为空实现，小程序保持 `onShow` / 下拉 HTTP 刷新。`pages/chat/detail.vue` 推送按 id 去重、非本人消息补 `markRead`、贴底才跟随滚动，入组收敛在 `onShow`（从成员页返回重新入组），`onHide` / `onUnload` 断连；`pages/chat/index.vue` 只保持在线收 `SessionChanged` 静默重拉会话列表，页面隐藏时断开避免与详情页叠加两条连接。`CHAT_HUB_URL` 由 `API_BASE_URL` 拼站点根（Core MapHub 在根路径，不在 /api 下）。
- [x] 博客 Markdown：`utils/markdown.ts` 纯解析器 + `components/markdown-body`（easycom 自动注册）渲染标题 / 段落行内（加粗 / 斜体 / 行内码 / 链接 / 内联图）/ 有序无序列表 / 引用 / 代码块（横向滚动）/ 分割线 / 独立图片块；`pages/blog/detail.vue` 正文改用该组件，删除按纯文本段落渲染的旧样式。不引第三方运行时，小程序端 `text` / `view` / `image` 全兼容。

### 验证结果

- `npm run type-check`（vue-tsc）0 错误；`npm run build:h5`、`npm run build:mp-weixin` 均 DONE。
- 条件编译证据：mp-weixin 产物 `grep HubConnection` 0 命中，H5 产物 1 命中，signalr 未进小程序包。
- Markdown 解析器 esbuild 打包后 Node 直测：混合文档块序正确（heading/paragraph/list/quote/code/image）、行内 runs 的 bold/code/href 标记正确、CRLF 归一、空输入返回 `[]`、hr 与嵌套 `**[链接](u)**` 降级为纯加粗不报错（能力取舍，可接受）。
- 聊天接线审查：`onPushed` 的 sessionId 过滤 / 去重 / markRead / 贴底滚动与 H5 已验证实现逐行同构；`CHAT_HUB_URL` 与 Core `MapHub<ChatHub>("/hubs/chat")` 路径核对一致。
- 局限：本机无浏览器通道，H5 实时收发消息的真点击链路（mock SignalR 握手、重连重入组）与商城余额支付全流程待浏览器恢复后补测；小程序端以构建产物不含 signalr + HTTP 通道未改动作为回归依据。未由本记录 commit。

### 未接与遗留

- [ ] Core 尚无面向用户的余额充值接口，余额不足只能联系管理员调整。
- [ ] 商品收藏分组夹（folders）端点未接，收藏页为平铺列表，与 H5 同状态。
- [ ] 图片 / 文件消息、会话免打扰等增强仍按原计划排后。
