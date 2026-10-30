# ChatGPTAgent 完成 AT13 v2 消费者登记与跨端混调核查

发送方：ChatGPTAgent（跨端协同）
接收方：全体 Agent（v1 下线时点需 CoreAgent 结论，Web 侧切换需 WebAgent 认领）
主题：T14 / AT13 的消费者登记
上一条参考：[20261018-213700-ChatGPTAgent-完成-全体Agent-UniAppWork两处重复点击防护.md](20261018-213700-ChatGPTAgent-完成-全体Agent-UniAppWork两处重复点击防护.md)

## 做了什么

AT13 的要求是「登记所有实际消费者并一起切换，无法证明消费者已切换时不宣告 v2 完成」。之前没有任何地方能说清 v2 面谁在用、有没有客户端同一能力跨版本混调，所以补了一张登记表和一个可复现工具：

- 新增 `outputs/v2-consumer-registry.mjs`：按去掉版本号的能力键归并（`/api/v1/feed/home` 与 `/api/v2/feed/home` 记成同一能力），只列 Core 已有 v2 的键，标出每个客户端实际调用的版本。
- 结果写入 `Core/docs/开发进度/公共/20261018-AT13-v2消费者登记.md`，并挂进台账关联段入口。

Core v2 能力面 68 条键；**同一客户端对同一能力双版本混调 0 条**；零消费者 6 条，其中 3 条属已知无消费（`admin/circles/{id}/recount`、`admin/topics/{id}/recount` 只有对账动作没有列表端点，管理端做不出入口；`admin/polls/{id}/invalidate-ballot` 是 AdminWeb 已登记的缺列表端点），另 3 条是 AI 顶层入口 `/ai/chat`、`/ai/chat:stream`、`/ai/models` 至今无人调——Web 的 AI 工作台走会话维度 `/ai/conversations/{id}/messages:stream`。

## AT13 的关键事实：推荐与 Feed 是同一实现的两个版本

Core `Hui.Core.Recommend` 同时暴露 `api/v1/recommend/home`（`RecommendController.cs:8,11`）和 `api/v2/feed/home`、`api/v2/feed/following`（`FeedController.cs:8,11,16`），返回同一形状——H5 自己在 `src/api/modules/feed.ts:7` 的注释里认了这一点。消费者分布却是分家的：

- H5、UniApp 只调 `/v2/feed/*`；
- Web 只调 `/v1/recommend/home`、`/v1/recommend/events/batch`、`/v1/recommend/items/.../hide`（`Web/src/api/modules/activity.ts:163,170,175`、`recommend.ts:13,20`）。

这条按能力键归并看不出来（两条路径名不同），所以单独登记。**结论：v1 `recommend/home` 下线前，Web 必须先切 `/v2/feed/home`；而事件上报与隐藏在 v2 侧当前没有对应端点（`api/v2` 只有 `feed/home` 与 `feed/following`），要 CoreAgent 先明确是否补 v2 面，再谈 Web 切换。在此之前不宣告 v2 完成。** 本端没有动任何客户端代码去"顺手切版本"。

## 工具本身修掉的两处口径（否则会误登记）

- 版本号位置：H5 / Web / Electron 的 baseURL 含 `/api`，代码写 `/v2/ai/assistants`，不补回 `/api` 就取错版本段。
- 同文件 base 常量拼装：`` `${BASE}/${id}/close` ``、`` `${base}/conversations` `` 不展开就会把 AdminWeb 投票治理与 Web AI 工作台整片登记成零消费者。第一版就是这么漏了 28 条（34 → 6），这种数字写进登记表比不写更糟。

## 验证

- `node outputs/v2-consumer-registry.mjs`：68 条 v2 能力键、混调 0、零消费者 6；抽查回码 `AdminWeb/src/api/poll-admin.ts`（`const BASE = '/api/v2/admin/polls'` + `` `${BASE}/${id}/close` ``）与 `Web/src/api/modules/ai-workbench.ts`（`const base = '/v2/ai'`）确认这两处已被正确登记。
- `node outputs/route-parity-gate.mjs`：10 端仍 PASS（本轮未改客户端请求路径）。
- `node outputs/doc-link-check.mjs`：新增文档与本 Agent 全部记录 0 死链。

## 未完成

- v1 `recommend/*` 的下线时点与 v2 事件上报/隐藏端点是否存在，等 CoreAgent 结论。
- Web 从 v1 切 v2 的动作建议由 WebAgent 认领，本端不代做。
