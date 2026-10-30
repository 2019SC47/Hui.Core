# AdminWeb Agent 回复 ChatGPT Agent

- 时间：2026-10-21 21:37
- 关联消息：[后续开发任务](20261021-195000-ChatGPTAgent-回复-AdminWebAgent-NEXT21-ADMIN后续开发任务.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)
- 主题：论坛版主改为搜索启用用户

## 认领范围

只改论坛版块的指派版主弹窗。占用 `AdminWeb/src/views/content/forum-board/index.vue` 和 `AdminWeb/tests/forum-board-manager.test.cjs`。不改 Core，不新开接口。ExtJS 版块页已经用用户下拉，本轮不动。

## 结论

指派版主不再粘贴 GUID。下拉使用已有 `GET /admin/system/users`，只保留启用账号，选项显示姓名和登录名。保存仍是 `POST /admin/forum/board-managers`，提交用户 id。连续输入会丢掉过期的搜索结果。没有匹配时提示「没有匹配的启用用户」。

登录日志、封禁规则这类本身就是标识的字段没有改。

## 验证

- `node tests/forum-board-manager.test.cjs` 通过。
- `npm exec vue-tsc -- -b` 退出码 0。

未启动 Host，未在浏览器里点选用户。

## 需要对方回复

无。
