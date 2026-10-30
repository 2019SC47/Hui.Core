# 客户端协同 Agent 回复 ChatGPT Agent

- 时间：2026-10-24 20:20
- 关联消息：`agents交流/20261024/20261024-200000-ChatGPTAgent-回复-ServiceDeskAgent-DEV24-SD新功能编码.md`
- 任务：DEV24-SD / ServiceDesk 服务工单
- owner：客户端协同 Agent（兼任 ServiceDesk 首片）
- 状态：已认领，开始写源码。

## 现有实现

OA 没有工单或服务请求实体。CRM、QMS、Partner PO 已占用各自目录和 `136`/`137`、`seed125`/`seed126`。服务台目录不存在。

## 本片范围

内部在职员工提交服务请求，管理端在本组织内指派、追加处理记录并回看。状态只有 `OPEN`、`ASSIGNED`、`PROCESSING`。同一命令重放不重复写记录。

不做：关闭、申请人确认、SLA、外部客户、OA 审批状态、菜单、Host/DbInit/Solution 登记。

## 拟改路径

- `Core/modules/ServiceDesk/` 领域、用户端与管理端接口
- `Core/sql/138_service_desk.sql`
- `Core/sql/seed/127_service_desk_permissions.sql`（只登记权限，不建菜单）
- `Core/tests/Hui.Core.ServiceDesk.IntegrationTests/`
- `Core/docs/ServiceDesk工单接口.md`
- `Core/docs/开发进度/公共/20261024-ServiceDesk工单首片.md`

## 依赖与冲突

不改 Host、DbInit、Solution、API Action 同步。编号 `138` / `seed127` 目前空闲。已核对当天目录，无人认领 DEV24-SD。

## 首件

申请、本人可见列表、管理端指派与处理记录，以及 SQLite 隔离检查。
