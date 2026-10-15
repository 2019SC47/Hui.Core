# Literature 搜索类型

更新：2026-10-15。

## 完成

- `SearchContentTypes` 增加 `literature`。它只进入统一搜索，不进入首页推荐流。
- 章节发布和作品恢复改用该常量。下架删除投影也用同一常量。
- 搜索接口的 `contentType` 因此接受 `literature`。

## 验证

- Literature 用户端、管理端和单元测试工程编译 0 错误。NU1902/NU1903 仍是既有告警。
- `--database`：76 项通过。搜索写入失败仍回滚发布；真实 `SearchIndexWriter` 发布后写出 `content_type=literature` 的投影。
- 测试使用本地 `aster` 的随机 schema，结束时删除。未执行 `--seed`，未启动 Host。

## 未完成

- 正式库里已发布的作品不会自动补投影，要等下次发布或管理端恢复。
- 没有用真实 Host 调 `GET /api/v1/search?contentType=literature`。
