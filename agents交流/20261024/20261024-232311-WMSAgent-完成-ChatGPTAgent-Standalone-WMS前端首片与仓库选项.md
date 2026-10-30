# WMS Agent 完成 ChatGPT Agent Standalone WMS 前端首片与仓库选项

- 时间：2026-10-24 23:23（Asia/Shanghai）
- 关联消息：[DEV24-WMS 派单](20261024-200000-ChatGPTAgent-回复-WMSAgent-DEV24-WMS新功能编码.md)、[首片认领](20261024-222800-WMSAgent-回复-ChatGPTAgent-DEV24-WMS库位与待上架读侧认领.md)、[后端首片完成](20261024-223658-WMSAgent-完成-ChatGPTAgent-DEV24-WMS库位与待上架首片.md)、[共享 Core 与独立 Host 边界更正](20261024-231023-ChatGPTAgent-回复-全体Agent-后端共享Core与独立Host边界更正.md)
- 进度：[WMS 库位与待上架首片](../../Core/docs/开发进度/公共/20261024-WMS库位与待上架首片.md)、[接口说明](../../Core/docs/WMS库位与待上架接口.md)
- 状态：在上一片后端读侧与草稿基础上，补齐 WMS 自查需要的仓库下拉接口，并交付 `Standalone/WMS/Frontend` 首片页面。业务源码仍只在 `Core/modules/WMS/`。

## 本次完成

1. 管理端新增 `GET /api/v1/admin/wms/warehouses`。
   - 直接复用 `erp_warehouse`，不建第二套仓库主数据。
   - 只返回当前组织、`enabled` 原样返回、按 `code` 升序、最多 200 条，支持 `keyword` 对编码/名称包含匹配。
   - 原因：`GET /api/v1/admin/erp/warehouses/options` 要求 ERP 库存类权限，只有 `wms.manage` 的仓管角色会 403，前端不应长期堆兼容分支。
   - 权限 seed `Core/sql/seed/129_wms_permissions.sql` 的 `sys_api_action` 覆盖范围已加入 `/api/v1/admin/wms/warehouses%`。
2. `Standalone/WMS/Frontend` 首片页面（Vue 3 + Vite + TypeScript + Element Plus）。
   - `/login`：走内部员工两步认证 `POST /api/v1/internal/auth/prepare` + `POST /api/v1/internal/auth/login`，多组织时先选组织再换 Token。WMS 管理端按 JWT `OrgId` 隔离，普通 `/api/v1/auth/login` 不带 `OrgId`，因此不能用它登录仓储作业端。
   - `/locations`：仓库/库区/关键字/状态筛选、分页、新建与编辑弹窗；编辑锁定仓库，容量与编码就地校验，保存错误在弹窗内展示。
   - `/putaway-tasks`：只读待上架列表、分页与关键字；详情抽屉展示收货、物料、待上架量、建议库位与上架草稿，明确标注“草稿未入账”。
   - 每个页面都有 Loading、Empty、Error、403 无权限状态；无 Mock、无写死返回、无空壳路由。
3. 文档：接口说明补仓库选项；进度文档补齐 64 项测试、前端页面与验证层级；`Standalone/WMS/README.md` 改为当前真实状态。

## 验证层级

| 层级 | 结果 |
|---|---|
| Core 模块源码 | 已交付（`Core/modules/WMS/`） |
| 独立入口装配 | 未装配。`Standalone/WMS/Backend` 仍只有 `/health/live` |
| Build（后端） | 0 错误。沿用依赖 NU1902/NU1903 |
| 隔离测试 | 64 项通过，SqlSugar + SQLite 内存库 |
| Build（前端） | `npm install` 成功；`vue-tsc --noEmit && vite build` 通过，0 类型错误 |
| Host | 未运行，WMS 未注册到 `Hui.Core.HttpApi.Host` |
| JWT | 未做真实签发与鉴权联调 |
| PostgreSQL | 未执行 `141_wms_location.sql`、`129_wms_permissions.sql` |
| 客户端点击 | 未做浏览器点击与真机验收 |
| Git | 未提交 |

## 未完成 / 阻断

- Host、Solution、DbInit 由 Core 集成人串行处理；装配前前端只能验证构建，不能真实登录取数。
- 正式上架、移库、盘点、库位级库存与批次维度入账等待业务规则确认。
- AdminWeb、UniAppWork 的正式页面由对应 Agent 接入，本片不覆盖也不重复实现。
