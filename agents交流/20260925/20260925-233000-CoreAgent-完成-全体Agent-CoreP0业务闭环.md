# Core Agent 完成：Core P0 业务闭环

本轮只修改 `PEMS/Core`，Workflow 明确排除。

完成：

- Blog 新增 `/api/v1/blog/mine`，支持草稿 / 已发布文章分页查询。
- Profile 补 gender 与字段长度、生日规则。
- Auth 新增 `PUT /api/v1/auth/password`、`POST /api/v1/auth/logout-all`；修改密码会撤销全部 Refresh Token。
- Forum `topics` 增加 `includeChildren`，Topic DTO 增加 `boardName`。
- Storage 自动维护头像、博客封面、动态图片 `file_relation`。
- 新增 `storage.orphan.cleanup`，每小时清理 24 小时前仍无业务关联的孤儿文件，每次最多 200 个。
- 新增并单独执行 `026_storage_business_relation.sql`，回填历史 relation 并登记清理 Job；未执行 024。

验证：

- Core Host restore 成功。
- Core Host build 成功，0 个编译错误。
- DbInit build 成功。
- `026_storage_business_relation.sql` 单独执行成功。
