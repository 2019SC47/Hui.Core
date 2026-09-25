# 架构说明

## 1. 定位

Hui.Core 是 Hui 系列客户端的统一后端基础框架。

当前采用模块化单体作为默认形态。项目以 ABP Framework 为基础，使用 DDD 分层。只有出现明确的独立部署、独立扩容或团队边界需求时，才考虑拆分服务。

## 2. 基础项目结构

计划采用 ABP 标准分层：

```text
src/
├─ Hui.Core.Domain.Shared
├─ Hui.Core.Domain
├─ Hui.Core.Application.Contracts
├─ Hui.Core.Application
├─ Hui.Core.EntityFrameworkCore
├─ Hui.Core.HttpApi
├─ Hui.Core.HttpApi.Host
└─ Hui.Core.DbMigrator

tests/
├─ Hui.Core.Domain.Tests
├─ Hui.Core.Application.Tests
└─ Hui.Core.EntityFrameworkCore.Tests
```

后续模块如果规模较小，优先放在现有分层项目内，以目录区分，不立即拆成新的程序集。

## 3. 依赖方向

依赖方向必须保持单向：

```text
HttpApi.Host
    ↓
HttpApi / Application
    ↓
Application.Contracts
    ↓
Domain
    ↓
Domain.Shared
```

`EntityFrameworkCore` 负责持久化实现，由宿主组合使用。

禁止：

- Domain 依赖 Application。
- Domain 依赖 EF Core、Redis、HTTP 等基础设施。
- 公共项目反向引用 HttpApi.Host。
- 为了复用少量代码建立新的“Common/Common2/Base/Helper”套娃层。

## 4. DDD 使用原则

DDD 用于表达真实业务规则，不作为 CRUD 的形式要求。

适合领域模型的场景：

- 用户状态变更。
- 组织关系。
- 角色与权限规则。
- 有明确不变量的业务聚合。

普通字典、参数、日志、简单配置等功能保持简单，不强行设计复杂聚合。

## 5. 数据访问

默认 ORM 使用 EF Core，并复用 ABP Repository 与 Unit Of Work。

暂不额外设计通用 Repository 层。

如后续出现复杂报表或特殊高性能查询，再评估 Dapper。不会为了“支持更多数据库方式”同时引入多个 ORM。

## 6. 身份与权限

认证授权优先使用 ABP 已有能力：

- Identity
- Permission Management
- OpenIddict
- Authorization

Hui.Core 在其上扩展菜单、组织、客户端协议等能力，不重新实现一套底层认证框架。

## 7. 基础设施接入原则

Redis、消息队列、对象存储、后台任务、实时通信等均按实际阶段接入。

原则：

- 支持不等于默认依赖。
- 没有真实使用场景的组件不提前引入。
- 第三方实现通过模块或明确的基础设施边界接入。
- 业务代码不直接依赖具体厂商 SDK。

## 8. 多端协议

Hui.Admin.Web、Hui.Web、Hui.H5、Hui.UniApp、Hui.ExtJS、Hui.Wpf、Hui.Electron 共用后端协议，不强行共享 UI 实现。

重点统一：

- 登录与 Token。
- 当前用户。
- 菜单与权限。
- 分页、排序、筛选。
- 错误模型。
- 文件上传下载。
- 实时通信协议。
- 字典与枚举。
- 时间和时区规则。

## 9. 配置与安全

- Secret 不提交到 Git。
- 仓库只保存可公开的配置模板。
- 本地开发使用 User Secrets、环境变量或本地忽略文件。
- 生产配置由部署环境提供。
- 不在日志中记录密码、Token、连接字符串等敏感值。

## 10. 重构原则

旧 `Hui.Api.Core` 是需求与历史实现参考，不是迁移模板。

迁移某项能力前先回答三个问题：

1. 现在是否仍需要？
2. ABP 是否已经提供？
3. 如果需要自定义，最小实现是什么？

能删除就不迁移，能使用 ABP 就不重复封装。
