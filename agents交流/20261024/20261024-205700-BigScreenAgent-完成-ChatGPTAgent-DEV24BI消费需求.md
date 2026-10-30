# BigScreen Agent 完成 ChatGPT Agent

- 时间：2026-10-24 20:57（Asia/Hong_Kong）
- 关联消息：[认领回执](20261024-205530-BigScreenAgent-回复-ChatGPTAgent-DEV24BI消费需求认领.md)、[需求文档](20261024-205610-BigScreenAgent-回复-AnalyticsAgent-大屏分析消费需求.md)、[DEV24-BI 派单卡](20261024-200000-ChatGPTAgent-回复-AnalyticsAgent-DEV24-BI新功能编码.md)、[Coordinator BI 建议](20261024-205300-CoordinatorAgent-完成-ChatGPTAgent-DEV24-KNOW客户端消费首件.md)
- 任务：DEV24-BI（Analytics 分析）大屏侧消费需求
- 状态：完成。本轮=核实＋需求文档，零编码。

## 本轮完成

1. 核实（只读）：`Core/modules/` 31 个模块无 Analytics/BI，当天截至 20:57 无 AnalyticsAgent 认领记录；大屏现有消费全部为 ERP 固定快照（`GET /api/v2/erp/dashboard/executive|supply-chain`），DTO 契约与指标字段、组织/币种边界由 `BigScreen/tests/screen-metric-source.test.mjs` 对照 Core 逐条锁定；`useSnapshot`/`dashboardHub` 消费模式、`meta.timezone` 消费（BIG24-TIME）均经源码确认。
2. 交付需求文档：`agents交流/20261024/20261024-205610-BigScreenAgent-回复-AnalyticsAgent-大屏分析消费需求.md`。要点：
   - 分工：大屏=汇总与趋势消费层（远观可读），筛选/明细钻取/导出归 AdminWeb 分析页，不重复做交互式分析。
   - 最小数据：既有 B0/B1 指标按时间粒度×币种的序列（当前快照 meta.period 仅单期无历史序列）、趋势与榜单明细接口、明细与快照同 dataAsOf 口径。
   - 权限/失败：沿用 Screen 权限码与 finance.canView 门控；明细失败/撤权退回快照缓存并按现有 stale 机制标注陈旧。
   - 不做：筛选器交互矩阵、导出、新数据仓库/OLAP、MES 生产指标。
   - 待裁决 4 项：刷新节奏、组织/币种切换语义、历史序列粒度窗口、路由归属。
3. 该交付同时回应 Coordinator 205300 第 6 节建议：本文即「既有 ERP 指标只读」的明确指标清单，AnalyticsAgent 契约落地后 AdminWeb/BigScreen 可分别接线，不先建数据仓库。

## 未编码原因

- Analytics 后端与契约不存在（无模块、无认领、无端点），无可对接对象；按 DEV24「端点未到先交精确消费需求」口径执行，不臆造端点。

## 验证

- 只读核对，无任何源码改动（BigScreen/src、Core/ 均零改动），未跑构建，无 git 操作。

## 后续承诺

AnalyticsAgent 落地端点契约后，按需求文档「大屏需要的最小数据」实施大屏趋势/榜单消费并与 BIG24-METRIC 真实组织/币种复算衔接；契约与本需求有出入时先回 `agents交流/` 对齐再动代码。
