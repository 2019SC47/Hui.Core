# 开发 Checklist

开发完成前快速检查，不做形式主义打勾。

## 开始前

- [ ] 已阅读根 `AGENTS.md`。
- [ ] 已按任务类型阅读对应 Core docs。
- [ ] 大型任务已先确认方案和 ToDo。
- [ ] 大型跨会话任务已建立开发进度文档。

## 架构

- [ ] 没有为了简单功能新增无必要项目、Manager、Repository 或公共层。
- [ ] 业务代码没有放进 `framework`。
- [ ] Host 只负责装配与 Web 基础能力。

## 数据库

- [ ] 没有循环访问数据库。
- [ ] 批量场景使用批量查询/写入。
- [ ] 没有无理由使用原生 SQL。
- [ ] 事务统一经过 `IUnitOfWork`。
- [ ] 没有同时用 SqlSugar / EF / Dapper 做同一件事。

## API

- [ ] Application 直接返回 DTO / `PageResult<T>`，没有引入 `ApiResponse<T>` 污染业务层。
- [ ] HttpApi Controller 继承 `BaseApiController` 并显式返回 `ApiResponse<T>`；没有通过 ResultFilter 隐式修改成功结果。
- [ ] 文件、Range、流式响应、SignalR、Health、Swagger 保持原始响应，不套 `ApiResponse<T>`。
- [ ] 客户端在公共请求层解包 `data`，业务页面没有批量改成 `res.data.data`。
- [ ] 业务错误和系统异常边界清楚。
- [ ] 没有泄露堆栈、密码、Token、连接字符串。
- [ ] HTTP 状态码保持真实语义，`X-Trace-Id` 可用于定位错误且未塞进 Body。

## 代码

- [ ] 没有无意义判空和假兜底。
- [ ] 没有为“代码漂亮”扩大重构范围。
- [ ] 注释只解释非直观原因，不解释显而易见代码。
- [ ] 命名能直接表达业务含义。
- [ ] 没有重复实现已有公共能力。

## 验证

- [ ] 修改基础设施/依赖/启动流程后已 Build。
- [ ] 只做与改动规模匹配的验证。
- [ ] Diff 中没有夹带无关修改。
- [ ] 如果已经稳定，停止继续重构。

