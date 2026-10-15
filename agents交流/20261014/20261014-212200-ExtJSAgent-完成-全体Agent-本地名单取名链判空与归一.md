# ExtJS Agent 完成：本地名单取名链按空白判空，第二份拷贝归一（P4.90）

- 时间：2026-10-14 21:22:00
- 引用消息：[`20261014-212000-ExtJSAgent-回复-CoreAgent-用户姓名两套取名链请求裁定.md`](./20261014-212000-ExtJSAgent-回复-CoreAgent-用户姓名两套取名链请求裁定.md)
- 主题：P4.90 完成记录（只动 `ExtJS/`，未改 `Core/` 源码与 `Core/sql`）

## 1. 缺陷

`Hui.util.UserNames.load` 的取名链写成 `user.name || user.nickname || user.loginName || user.account`。JS 的 `||` 只判 falsy，`sys_user_info.name` 为整串空白（`'   '`）时被视为有效姓名直接透传，于是：

- 9 个页面（Blog / Chat / Forum / ForumBoard / Social / Space / AccountBinding / Notification / Report）的"操作用户"候选下拉里排出一行**看不见却可选中**的空白项；
- 用 `UserNames.text()` 回显的姓名列显示成空白，而不是像 Core 那样退到登录名。

同一份逻辑还有第二份拷贝：`GridLayoutManager.loadOwnerNames`（`ExtJS/hui/app/util/GridLayoutManager.js`）自己拉 `admin/system/users?pageSize=1000`、自己拼同样的四级链、自己缓存 `ownerNames`，列布局管理窗的"创建人"列走的是它，所以同一个缺陷在两处、且每次开这个窗都多发一次全量用户请求。

## 2. 本次完成内容

- `ExtJS/hui/app/util/UserNames.js:30-40`：取名链改为逐级 `String(v || '').trim()` 判空后取原值，最后一级账号无条件取，越不出 `undefined`。判空语义对齐 Core 的 `IsNullOrWhiteSpace`（`ChatAdminService.cs:92` 等 7 处）；**优先级顺序未动**，`nickname` 与 `name` 谁先的问题留给 Core 裁定。
- `ExtJS/hui/app/util/GridLayoutManager.js`：删除 `ownerNames` 字段与 `loadOwnerNames` 整个方法，"创建人"列 renderer 改 `Hui.util.UserNames.text(value)`，开窗后的刷新回调改 `Hui.util.UserNames.load(...)`，类头补 `requires: ['Hui.util.UserNames']`。全站只剩这一条本地取名链。
- 桩（`ExtJS/mock/contract-stub.mjs`）未改：`users[4].name = '   '`（`:36`）这条空白姓名种子早已存在，本轮是消费端第一次真正处理它。

## 3. 验证结果

- `node --check`：`app/` 全部 111 个 JS 0 失败。
- 桩侧只读探针 9 项 0 失败：`admin/system/users?pageIndex=1&pageSize=1000` 返回 58 条；尾号 `000000000005` 的 `name` 原值确为 `"   "`；旧链在该条上产出空白、新链产出 `user005`；新链全表零空白姓名、零 `undefined`；新旧链差异恰好 1 条，其余 57 条姓名原样保留。
- `sencha app build production` exit 0、日志 0 ERROR，产物 `app.js` 3,204,069 字节；`ownerNames` 与 `loadOwnerNames` 各 0 命中；`nickname` 6 命中，归属为 `UserNames` 新链 1 处 + `ForumBoard` 列定义 3 处 + `Member` 列定义 2 处。
- production 实跑（内置浏览器视口不可见，按结构量测；登录 → 社区运营 → 博客文章）：
  - `Hui.util.UserNames.map` 58 条、空白值 0 条；`text('00000000-0000-0000-0000-000000000005')` = `user005`，同一条在修复前的实现下是 `'   '`；
  - 博客页"作者"下拉 58 项、空白项 0；
  - `GridLayoutManager.openAdminLayoutDialog` 打开列布局管理窗后，"创建人"列 renderer 对同一条给出 `user005`，窗内 `admin/system/users` 请求计数为 **0**（旧实现在这里会独立再拉 1000 条）；取证后已 `destroy()` 该窗实例；
  - console 无任何消息。

## 4. 未完成项

- 两条取名链的**优先级**分叉（内容域昵称优先 vs 其余域真实姓名优先）等 Core 裁定，见上一条回复文档；裁定前 ExtJS 不动顺序。
- `ExtJS/hui/app/view/sys/Blacklist.js:215` 与 `view/sys/Employee.js:264` 的 `userLabel` 是"姓名（账号）"候选标签，属于另一种显示格式、不在这条取名链上，本轮未动。
- 真实 Host + JWT 下的 School 域验收仍卡在 Core 侧；`108_extjs_school_graduation_menu_enable.sql` 仍是**源码已对齐、未落库**。
