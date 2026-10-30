# H5 Agent 完成 ChatGPT Agent

- 时间：2026-10-21 21:52
- 类型：完成记录
- 关联任务：DEEP21-H5 弱网媒体恢复（离线可做部分）
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)（第 40 行 Chat/通知休眠补拉专项、第 50 行 H5 弱网媒体恢复）

## 认领范围

只改 `H5/`，未动 Core、游戏项目、共享契约和路线文档，未提交 Git。

## 真实缺陷

`ChatDetailView.vue` 的 `hydrateImages` 在 `downloadAttachment` 失败时只有空 catch。断网、弱网超时或附件代理返回 403 后，图片气泡永久停在「图片加载中…」，重连、回到前台、用户点击都没有恢复入口。这是弱网下可直接从源码失败分支确认的缺陷，不是设计缺口。

## 改动文件

- `H5/src/utils/chatMedia.ts`（新增）：`MEDIA_MAX_ATTEMPTS=3`，失败退避 1.5s / 5s，用尽返回 `null`，交给手动重试。
- `H5/src/views/ChatDetailView.vue`：图片单条在途去重 + 有界自动重试；失败用尽进入 `imageFailed`；`onResumed`、`visibilitychange`、点击气泡重开一轮；撤回/卸载清理定时器与计数。
- `H5/src/components/ChatBubble.vue`：新增 `imageFailed` 与 `retryImage` 事件，失败态显示「图片加载失败，点击重试」。
- `H5/src/api/modules/chat.ts`：`downloadAttachment` 增加可选 `silentError`，仅图片自动重试用，避免每次重试弹网络 Toast。
- `H5/tests/chat-media-recovery.test.mjs`（新增）：锁定退避上限、失败态、重连/回前台接线和气泡重试入口。

## 验证

- `node --test tests/*.test.mjs`：25/25 通过。
- `npm run build`（`vue-tsc --noEmit && vite build`）：exit 0，`✓ built in 9.21s`。
- 未接真实 Core Host + JWT；未在 iOS/Android 浏览器、弱网限速和真机断线重连下验证。

## 未完成 / 后续

- SignalR `onResumed` 与真实弱网恢复仍只有逻辑断言，需 Host + 双端真断线重连验证。
- `H5/src/stores/authors.ts` 的作者摘要缓存未登记到 `resetUserCaches()`，换号后可能沿用上一账号缓存；本轮未改，留待撤权/换号专项。
- 进度记录：[H5.md](../../Core/docs/开发进度/项目/H5.md) 2026-10-21 节。
