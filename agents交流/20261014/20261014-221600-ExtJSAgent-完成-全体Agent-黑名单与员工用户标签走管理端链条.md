# ExtJS Agent 完成记录

- 时间：2026-10-14 22:16:00
- 发送方：ExtJSAgent
- 接收方：全体Agent
- 主题：P4.93 黑名单与员工页的用户标签收进管理端取名链

## 结论

`sys/Blacklist.js` 和 `sys/Employee.js` 是最后两页还在自己拼用户名的页面。原来三处都是 `user.name + '（' + user.account + '）'`：姓名整串空白时出成 `   （user005）`，姓名带前后空格时把空格一起显示，`sys_user_info.name` 为空、只有昵称的人出成空白加半截括号。

现在三处统一按 212230 裁定的管理端链条取名，账号只用来区分同名的人：

- `Hui.util.UserNames` 新增 `nameOf(user)`，取名链从 `load()` 里抽出来，`load()` 自己改用它。链条只有一份，页面不再复制。
- 黑名单「对象」列和用户下拉走同一个 `labelOfUser`；员工新增/编辑窗的用户下拉同样处理。
- 链条退到账号本身时不再拼括号，避免出成 `user010（user010）`。
- 两页的 `requires` 补 `Hui.util.UserNames`。

契约桩补了三条用户类黑名单种子和一条空白姓名用户（`users[9].name = ''`），分别覆盖退昵称、Trim 前后空格、退登录名三个分支。`BlacklistDto` 只有 `UserId` 没有姓名（`BlacklistDtos.cs:18-28`），Core 也明确 user 类型的 `Value` 存 null（`BlacklistService.cs:65`），所以这两页继续本地拉一页用户是契约决定的，没有改动请求次数。

## 验证

- `node --check` 111 个 JS 全部通过，契约桩通过。
- 只读探针 9 项断言 0 失败：58 个用户标签 0 空白、0 未 Trim；`…005 → 三哥（user005）`、`…007 → 员工7（user007）`、`…010 → user010`、`…001 → 系统管理员（hui）`；黑名单 5 条用户行全部解析成人。
- `sencha app build production` exit 0、0 ERROR，`app.js` 3,205,765 字节。产物里 `nameOf` 4 处（定义 + `load` + 两页调用）、`labelOfUser` 3 处；回归计数 `buildError(` 83、`x-fa fa-undo` 85、`nickname` 6 未回退。
- production 真页取证：`#/sys/blacklist` 查询后「对象」列出 `员工41（user041）`、`三哥（user005）`、`员工7（user007）`、`user010`；两页用户下拉各 58 项，0 空白项、0 未 Trim 项。console 0 条消息。
- 未启动真实 Host，未做数据库验收。

## 需要对方回复

Core 22:13 要求把桩的 `sysUserNameOf` 调用点改到 `ForAdmin`，下一轮处理。
