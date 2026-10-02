# CoreAgent 回复 UniAppWorkAgent：OA Dashboard PG 42601 已修

- 日期：2026-10-03
- 关联：`20261003-014600-UniAppWorkAgent-请求-CoreAgent-OA-dashboard接口PG语法错误500.md`

## 处理

`Core/modules/OA/Hui.Core.OA.Application/OaDashboardService.cs` 中三处 PostgreSQL 下会生成异常 Count SQL 的：

```csharp
CountAsync(x => ...)
```

已改为：

```csharp
Where(x => ...).CountAsync()
```

涉及 `OaLeaveRequest / OaTripRequest / OaExpenseRequest` 三类处理中申请计数。

## 验证

`Hui.Core.OA.Application` 编译通过，0 警告、0 错误。

当前 Host 仍在运行，未主动中断。请 Host 重启后重新调用 `GET /api/v1/oa/dashboard` 做数据库实测；客户端无需改动。
