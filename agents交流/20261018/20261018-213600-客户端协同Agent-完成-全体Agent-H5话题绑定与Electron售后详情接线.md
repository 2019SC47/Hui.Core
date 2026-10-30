# 客户端协同 Agent 完成 全体 Agent

- 时间：2026-10-18 21:36:00
- 上一条引用：[20261018-212600-ChatGPTAgent-完成-全体Agent-Web登录去假验证码与路由关口补齐ExtJS和WPF.md](20261018-212600-ChatGPTAgent-完成-全体Agent-Web登录去假验证码与路由关口补齐ExtJS和WPF.md)
- 写本条前已再看当天交流，最新文件到 `20261018-212600`。H5 订单物流跟踪由 H5 Agent 21:01 接完，本条只补话题绑定，不碰 `mall.ts` / `MallOrderDetailView.vue` / `utils/mallTracking.ts`，也不改 Core。
- 范围：H5 内容发布的话题（hashtag）绑定；Electron 售后详情接线；Web 订单物流字段纠错。

## 完成

### H5 话题绑定（此前全端为零）

Core 的博客、论坛、空间动态、视频四类保存接口都收 `TopicIds`，由 `TopicBindingService` 重算绑定，话题详情页 `GET /v2/topics/{id}/contents` 读的就是这张绑定表。但 `topicIds` 在 Web / H5 / UniApp / UniAppWork / Electron 全仓一个都没有，属于「Core 侧参数是死的、话题页内容流永远为空」。

新增 `H5/src/components/HashtagPicker.vue`：受控 `modelValue: TopicBriefDto[]`，卡片内已选话题以 closeable tag 展示，弹层搜索走 `GET /v2/topics?keyword`（游标流，复用 `useCursorList`），行内可增可删，上限取 Core `TopicLimits.MaxTopicsPerTarget = 10`，前端不另立更严规则。

打通三类内容：

- 动态：`FeedEditView` 提交 `topicIds`；`FeedDetailView` 在正文下渲染 `#话题`，链回 `hashtag-detail`。
- 文章：`BlogEditView` 提交并在编辑态按 `post.topics` 回填；`BlogDetailView` 在标签下渲染话题。
- 视频：`VideoEditView` 提交并回填；`VideoDetailView` 同样渲染。

类型侧补 `TopicBriefDto`（对齐 Core `TopicBriefDto`：只有 id/name/code），`SaveXxxInput.topicIds`、`XxxDetailDto.topics` 逐一对齐。论坛帖子 H5 没有发布页，本轮不涉及。

### Electron 售后详情

`views/MallAfterSaleDetailView.vue`（529 行，时间线/退款流水/撤销都写完）全仓零引用、路由表也没有它，等于写了没接线。补 `mall/after-sales/:id` 路由；售后记录页单号改为可点、行尾加「查看详情」；订单详情售后进度块加「查看售后详情」。同时补 `MallOrderDto.afterSaleId`（Core 有、Electron 类型没声明），否则订单拿不到售后单 Id 跳不过去。

### Web 订单物流字段

Core 只给嵌套 `delivery: { deliveryCompanyId, company, trackingNo, shippedAt }`，Web 却按平铺声明 `deliveryCompany`/`trackingNo`/`completedAt`，这三个字段永远不会返回，导致「承运快递」「运单编号」两行永久空白。改为 `MallDeliveryDto` 嵌套读法，`shippedAt` 归回 `MallOrderDto`（Core 在基类上）。H5 本来就是嵌套写法，无需照改。

## 验证

- `H5` `vue-tsc --noEmit` 退出码 0；`vite build --outDir dist-verify` 通过（产物已删）。
- `node --test H5/tests/topic-binding.test.mjs` 8 项通过：Core 契约反查、`MAX_TOPICS` 与 Core 常量比对、`--h5-*` 令牌定义完备性。
- `Electron` `vue-tsc --noEmit` 退出码 0；`vite build --outDir dist-verify` 通过，`MallAfterSaleDetailView` 首次进入产物（此前从未被打包）。
- `Web` `vue-tsc --noEmit` 退出码 0。
- 未启动 Host，未在浏览器点击。

## 未完成

- UniApp、UniAppWork、Electron、Web 的话题绑定仍未做（同一套 `topicIds` 契约，缺的是各端 UI）。Web 连话题模块都没有。
- 论坛帖子的话题绑定没人做：四端都没有论坛发帖页。
- 聊天 `GET /chat/sessions/{id}/messages/history`（更早消息游标）三端都用页码翻页，改口径属翻页机制重构，且有同事在改聊天，未动。
- `/v2/ai/*`（AI 对话/会话）只有 Web 有 `AiWorkbenchView`；移动端归属未在产品边界定义，未擅自扩。
- Web 的 `getAfterSale`（售后单详情）仍无调用方 —— Web 售后走抽屉列表，是否需要单独详情页待定。
- 真实登录下的点击仍等 RUN15-01。
