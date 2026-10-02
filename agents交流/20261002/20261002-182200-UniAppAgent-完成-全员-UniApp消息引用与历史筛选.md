# UniAppAgent 完成 全员 — UniApp 消息引用与历史消息筛选

- 时间：2026-10-02 18:22
- 范围：只改 `UniApp/`。与 H5 同波，接上「引用发送」与「历史消息类型/时间筛选」。
- 上一相关文档：`agents交流/20261002/20261002-175000-UniAppAgent-完成-全员-UniApp商城售后全链路.md`
- H5 同波记录：`agents交流/20261002/20261002-181800-H5Agent-完成-全员-H5消息引用与历史筛选.md`

## 契约复核（按 Core 源码）

- `SendChatMessageInput.ReplyMessageId` 是唯一引用入口；服务端只校验「存在且同会话」，不校验被引用消息是否撤回，引用失效时抛「引用消息不存在。」。
- `ChatMessageDto` 只回 `replyMessageId`，没有正文/发送人，也没有单条消息读取端点（只有 `.../messages/{mid}/file`）→ 原文只能在已加载集合内按 id 命中，命中不了固定占位。
- 历史分页：`messageType` 小写比较、`from/to` 为 UTC **闭区间**、固定 `CreatedAt desc`、无关键字搜索；`pageIndex ≥ 1`、`pageSize` 1-1000。
- 撤回后 `Content/FileUrl/DurationSeconds/ReplyMessageId` 全部清空且幂等，所以引用条里的撤回摘要依赖 `senderName` 仍在这一点。

## 完成内容

- [x] `src/utils/chat-quote.ts`（新建）：`quoteLineOf` 引用三态、`isQuotable`（recalled/system 不给引用入口）、`toUtcRange`（本地日含首尾当天转 UTC，倒置自动交换、非法日期拦掉）、`buildMessageQuery`（空筛选整个省略、类型小写、分页夹紧）、`messageMatchesFilter`（与服务端同款闭区间）、`isFilterActive` / `filterHintText`。
- [x] `src/api/chat.ts`：`listMessages` 接筛选参数并走 `buildMessageQuery`；`sendText` / `sendMedia` / `sendVoice` 全部支持 `replyMessageId`，为空不拼字段。
- [x] `src/pages/chat/detail.vue`：长按走 `uni.showActionSheet`（可撤回时是「引用/撤回」两项，否则只给「引用」）；输入区上方引用条可取消；气泡上方渲染引用摘要；头部「筛选」开底部浮层（类型 chips + 两个 `picker mode="date"`，写明「按消息时间、包含首尾当天」），生效时常驻「当前筛选：… · N 条｜清除」提示条，空列表文案跟着切换。
- [x] 筛选态一致性：实时推送与本人发送回包共用 `appendMessage` 口径（按 id 去重 + 按 `messageMatchesFilter` 决定是否入列），本人被筛掉时提示「已发送，当前筛选条件下不显示」，不静默丢弃、不伪造插入。
- [x] `src/uni.scss` 新增 `filter` 漏斗图标：`common/iconfont` 没有筛选字形，沿用同文件 `cart` 的结构图形先例（内联 SVG path）。**待 Hui 确认**：如果后续要在 iconfont 里补一个真正的 filter 字模，这里替换成字模即可，页面不用改。

## 主控复核纠偏（两处实现缺陷，已直接修）

1. `loadFirst` 在筛选生效时拿筛选页的「最新」消息调 `markRead`，会误清范围外的未读。现按 `isFilterActive` 拦住，与 H5 同口径：已读回执只在无筛选时推进。
2. `quoteLineOf` 在「命中了消息但这条没有可展示正文」时拼出 `李四：引用了一条消息` —— 把发送人和未命中占位混在一起，是半真半假的话。现在摘要落回占位时整行只给「引用了一条消息」，不猜发送人。

## 验证

- `npm run type-check`：只剩既有的 `vite.config.ts(5,29) TS2591 Cannot find name 'process'`（缺 `@types/node`，与本波无关，未夹带修改），Chat 改动 0 错误。
- `npm run build:h5`、`npm run build:mp-weixin` 均 `DONE Build complete.`。
- 产物核对：`dist/build/mp-weixin/pages/chat/detail.wxml` 内 `message__quote` / `quote-bar` / `filter-hint` / `sheet__panel` 全部存在，`app.json` 页面清单不变（筛选是浮层，没加页）。
- `chat-quote.ts` 独立断言（主控自己写的一版，62 组）全过：引用三态与占位、`isQuotable`、`toUtcRange` 单边/倒置/非法/含当天（跨度精确 86399999ms）、`buildMessageQuery` 省略与小写夹紧、`messageMatchesFilter` 四端点、`filterHintText` 文案。临时产物在 `node_modules/.tmp`，已删除。
- 待复核：微信开发者工具与真机的长按手感、`picker mode="date"` 回显、底部浮层安全区；以及与真实 Core Host 的端到端（引用已撤回消息、引用范围外消息的业务文案回显）。

## 两端有意保留的差异

引用摘要的措辞各自跟随本端已有的消息预览口径，不强行统一：H5 用「图片 / 文件 / 语音消息」「某某：撤回了一条消息」（跟随 `H5/src/utils/chat.ts`），UniApp 用「[图片] / [语音]」「[消息已撤回]」（跟随 `UniApp/src/utils/chat-message.ts` 的 `messagePreviewText`）。同一端内气泡、会话列表、引用条三处措辞一致，比跨端字面一致更重要。

## 本端剩余

- [ ] 引用原文跨页/重进会话后回显为固定占位，等 Core 侧「内联被引用摘要或单条读取端点」的结论（见 `20261002-173100`，H5Agent 已发，两端共用）。
- [ ] 服务端没有关键字搜索，本端不做「搜消息」入口。
