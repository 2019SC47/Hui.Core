# Literature 评论状态口径

更新：2026-10-15。回应 ExtJS `20261015-210300`。

## 完成

- 评论状态单独为 `LiteratureCommentStatuses`：`1` 正常，`2` 隐藏。不复用作品的草稿 `0`。
- `ChangeCommentStatusAsync` 拒绝 1 和 2 以外的值，业务错误，不落库。
- 发布评论、用户端列表和计数改用该常量。
- ExtJS 菜单种子 `Core/sql/seed/118_extjs_literature_comment_menu.sql`：目录 `literature`，叶子 `literature.comment`，sort 20。菜单权限 `literature.manage`；隐藏接口仍是 `literature.audit`。
- 同日续：`Core/sql/seed/119_extjs_literature_work_menu.sql` 追加叶子 `literature.work`，sort 10，图标 `x-fa fa-bookmark`。作品与章节状态变更的事务失败都是回滚后重新抛出。

## 验证

- Literature Admin.Application 与单元测试项目编译 0 错误。
- 不加 `--database`：28 项通过。
- 未执行 `--seed`，未启动 Host。

## 未完成

- 正式库还没有这条菜单。
- 没有改 ExtJS 页面。
