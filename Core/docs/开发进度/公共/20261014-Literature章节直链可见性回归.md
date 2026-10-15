# Literature 章节直链可见性回归

更新：2026-10-14。LIT-01 已有源码，本次补齐公开阅读的一项权限阻断；不代表 Literature 全链验收完成。

## 完成

- 入口：`GET /api/v1/literature/chapters/{id}` → `LiteratureController.GetChapterDetailAsync` → `LiteratureService.GetChapterDetailAsync`。
- 原实现只检查章节是否发布。父作品为草稿或下架、章节仍已发布时，匿名与普通读者能直接拿到发布正文。
- 读取方法增加作品状态检查，普通读者必须同时满足作品与章节已发布。沿用作品详情的异常语义，保留作者查看自己内容的能力；没有改路由、DTO、数据库或管理状态协议。
- 测试加入实际 Application 与 PostgreSQL 服务回归；默认仍运行原 9 项无数据库断言，显式 `--database` 才执行数据库用例。

## 验证

- 修复前在本机 `aster` 随机隔离 schema 复现：`work=0 / chapter=1 / anonymous` 应拒绝却返回正文。
- 修复后 47 项通过：原 9 项，加 27 种作品状态×章节状态×角色组合，以及 11 项正文快照断言。覆盖作品下架后匿名/普通读者拒绝、章节草稿不外露、作者可查看草稿、读者仍收到发布快照。
- 定向 Build 0 错误；16 项 NU1900 警告均为 NuGet 漏洞数据源不可访问。使用 `-m:1 -p:UseSharedCompilation=false` 避开当前沙箱编译管道权限问题。
- 数据库测试只创建随机 `literature_visibility_test_<guid>` schema，SqlSugar CodeFirst 建立三个测试表；`finally` 删除该 schema。未运行正式迁移或种子。

复跑：

```powershell
dotnet build Core/tests/Hui.Core.Literature.UnitTests/Hui.Core.Literature.UnitTests.csproj --no-restore -m:1 -p:UseSharedCompilation=false
dotnet run --project Core/tests/Hui.Core.Literature.UnitTests/Hui.Core.Literature.UnitTests.csproj --no-build --no-restore -- --database
```

数据库连接优先取 `ASTER_LITERATURE_TEST_CONNECTION`，否则读取现有 Host User Secrets；仅允许本机 `aster`。执行进程需要本机数据库网络访问权限。

## 待推进

- 本次未验证 Host/JWT、浏览器阅读页面、正式迁移、并发下架与读取。
- 下架内容重新发布、进度所指章节归属、发布及反馈写入的工作单元开启与回滚，需要继续做实际服务回归；源码核对有疑点，本次不把这些路径记为已验收。
- 10:55 接口开放记录与实际 Feedback Controller 不一致：实际前缀为 `/api/v1/feedback`、`/api/v1/admin/feedback`，列表为 `mine`，管理处理为 `process`。后续契约整理应以 Controller/DTO 为准，不能按旧记录新增兼容路由。
