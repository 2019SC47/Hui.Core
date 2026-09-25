# 模块规划

本文件记录 Hui.Core 计划中的业务与基础能力边界。

## Core System

第一批系统能力：

- Identity：用户、角色、登录相关扩展。
- Organization：组织机构与成员关系。
- Permission：权限定义与授权。
- Navigation：菜单与客户端导航。
- Dictionary：字典与枚举扩展。
- Setting：系统参数与业务配置。
- Audit：审计与操作记录扩展。

这些模块优先复用 ABP 已有能力，不重复实现底层框架。

## Infrastructure

按需求逐步启用：

- Cache：Redis / 分布式缓存。
- Storage：本地或对象存储。
- Messaging：消息队列。
- Realtime：SignalR。
- Scheduling：后台任务与调度。
- Observability：日志、Tracing、Metrics。

基础设施只提供明确边界，不建立万能 Infrastructure Service。

## Legacy Capability Review

旧 `Hui.Api.Core` 中以下能力进入待评估清单：

- Auth
- Community
- Chat
- CloudDisk
- Payment
- Throttle

每项迁移前标记：

- `KEEP`：业务能力仍然需要，重新实现。
- `MERGE`：合并到现有 ABP/Hui 模块。
- `DROP`：历史实验能力，不再迁移。

## Client Families

Hui.Core 最终服务以下客户端：

- Hui.Admin.Web
- Hui.Web
- Hui.H5
- Hui.UniApp
- Hui.ExtJS
- Hui.Wpf
- Hui.Electron

客户端共享 API 协议和权限模型，不强制共享 UI 或客户端基础代码。
