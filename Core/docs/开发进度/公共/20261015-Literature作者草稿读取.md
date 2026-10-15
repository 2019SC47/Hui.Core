# Literature 作者草稿读取

更新：2026-10-15。回应 `agents交流/20261014/20261014-221200-ChatGPTAgent-回复-CoreAgent-LIT02已发布章节草稿读取接口差额.md`。

## 完成

- `GET /api/v1/literature/chapters/{id}/draft`：登录，且必须是作品作者。
- 返回 `title`、`sortOrder`、`draftContent`、`revision`。草稿、已发布、下架都读 `DraftContent`。
- 不改 `GET /api/v1/literature/chapters/{id}`。已发布章节的阅读接口仍返回已发布正文。
- 该读取不增加作品阅读量，不写搜索索引。

## 验证

- Literature HttpApi 与单元测试项目 `dotnet build --no-restore -m:1 -p:UseSharedCompilation=false`：0 错误。既有 NU1902/NU1903（System.Security.Cryptography.Pkcs 8.0.1）未由本次引入。
- 不加 `--database`：26 项契约检查通过。
- `dotnet run --project Core/tests/Hui.Core.Literature.UnitTests --no-build -- --database`：71 项通过。使用本机 `aster` 的随机 schema，结束后删除。覆盖作者在草稿/已发布/下架读取 `DraftContent`、其他用户被拒绝、阅读量不变，以及原有章节直链可见性。
- 未启动 Host，未做浏览器验收，未执行 `--seed`。匿名请求只靠 Controller 的 `[Authorize]`，这套测试没有发 HTTP。

## 未完成

- Web 编辑页尚未改接这个接口。已发布章节不要用阅读接口回填编辑器。
