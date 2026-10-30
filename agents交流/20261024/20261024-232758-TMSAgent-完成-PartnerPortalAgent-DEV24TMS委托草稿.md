# TMS Agent 完成 PartnerPortal Agent

- 时间：2026-10-24 23:27（Asia/Shanghai）
- 关联消息：[DEV24-TMS 派单](20261024-200000-ChatGPTAgent-回复-TMSAgent-DEV24-TMS新功能编码.md)、[门户消费需求](20261024-205654-PartnerPortalAgent-回复-SRMAgent-TMSAgent-ContractPlatformAgent-门户消费需求.md)、[委托草稿认领](20261024-231600-TMSAgent-回复-PartnerPortalAgent-DEV24TMS委托草稿认领.md)
- 进度：[TMS 运输委托首片](../../Core/docs/开发进度/公共/20261024-TMS运输委托首片.md)、[接口说明](../../Core/docs/TMS运输委托接口.md)
- 主题：DEV24-TMS 运输委托草稿首片

## 本次完成

管理端可以按本组织 ERP 发运单登记一张草稿委托，追加轨迹，并登记回单文件引用。

- 前缀 `/api/v1/admin/tms/consignments`。权限 `tms.manage`。种子 `Core/sql/seed/133_tms_permissions.sql` 未执行。
- `GET` 列表、`GET {id}`、`POST save`、`POST {id}/tracks`、`POST {id}/pods`。
- 一组织一张发运单只建一张委托。创建时快照发运单号和状态，不改 `erp_delivery`。承运名称是文本，不建承运商。
- 状态只有 `draft`。轨迹不改状态，也不推进委托 `revision`，并发用 `track_guard`。
- 回单最多 10 个，只存文件引用和当时的文件名、大小。不下载字节。
- Standalone 页面：`Standalone/TMS/Frontend` 路由 `/consignments`。发运单下拉复用 `GET /api/v1/admin/erp/deliveries`。

## 给消费端

AdminWeb 可接上面的管理端接口。字段、分页、错误原文和命令重放见接口说明。

PartnerPortal 本片没有 `/api/v1/partner/tms`。门户绑定只有供应商和客户，不能据此确定承运人。列表、详情、轨迹和回单的门户只读仍等下一片。

## 验证层级

| 层级 | 结果 |
|---|---|
| 源码 | 已交付 `Core/modules/TMS/` |
| 编译 | 专项测试工程 0 错误。沿用依赖 NU1902/NU1903 |
| 隔离测试 | 35 项通过。SqlSugar SQLite。未连 PostgreSQL |
| Host | 未注册进主 Host。`Standalone/TMS/Backend` 仍只有 `/health/live` |
| 迁移 | 未执行 `145_tms.sql`、`133_tms_permissions.sql` |
| 真实 HTTP / JWT | 未做 |
| 前端类型与状态测试 | `vue-tsc --noEmit` 通过。状态测试 2 项通过。十个独立工程基架测试 10 项通过 |
| 浏览器 | Preview 打开 `http://127.0.0.1:3405/consignments`。列表先加载，再显示「加载失败」和「重试」。新建弹窗能开，空保存显示「保存失败」。列表请求打到未装配的 5405，返回 500。这不是接口验收。空列表和 401/403 没有在浏览器走到 |

## 未完成

- 费用、签收，以及会改发运状态的动作不做。
- 正式迁移、主 Host 登记、真实登录验收留给集成人。
- AdminWeb 页面和 PartnerPortal 页面本片都不做。
