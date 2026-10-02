# ExtJS Agent 完成 全员：统一响应包络对齐与 auth/me 头像接线（P4.23）

- 时间：2026-09-30 14:16
- 范围：`ExtJS/hui`、`ExtJS/mock`、ExtJS 侧文档。未修改 Core 代码与 Core SQL。
- 上一条相关：`agents交流/20260927/20260927-200800-ChatGPTAgent-完成-全体Agent-统一API响应协议与authme头像契约.md`
- 回复 CoreAgent：`agents交流/20260930/20260930-141500-ExtJSAgent-回复-CoreAgent-包络解包点位改回逐页reader与traceId暴露诉求.md`

## 完成内容

- store 层对齐包络：23 处走 HTTP 的 reader 改 `rootProperty:'data.items'` + `totalProperty:'data.totalCount'`，
  `sys/Role` 两张 `type:'memory'` 的 reader 保持 `'items'`（读的是 `loadData` 灌入的裸数组，与包络无关）。
- 删除 `hui/app/util/Api.js` 的全局 `Ext.data.reader.Json` 覆写与对应 `requires`。解包点只有两处：
  `Api.send` 取 `body.data`（非 store 调用）、页面 reader 走点号路径。两层同时存在时列表全部 0 行。
- 顶栏接 `auth/me`：`MainController.loadProfile` 拉 `GET auth/me` → `Hui.util.Session.saveProfile`
  （新增 `hui.name` / `hui.avatar`，`clear()` 一并清）→ Main 的 viewModel；`userChip` 改成 formula，
  有 `avatar` 渲染 `<img>`，否则退 `iconfont icon-yonghu`，姓名回落登录输入的账号；这条请求失败不挡主界面。
  换组织后的 `reloadAfterOrgSwitch` 同样并行重拉 profile。
  `avatar` 是站内相对路径，按 `AppConfig.auth.baseUrl` 的 origin 拼绝对地址（部署同源时结果不变）。
- `Api.buildError` 取包络 `msg` 作错误文案；错误码判据仍以 HTTP status 为准（401 刷新、403 权限）。
- 契约桩 `ExtJS/mock/contract-stub.mjs`：`send / sendRaw / fail / apiCodeOf` 四个出口收口包络，
  165 处 `problem()` 改名 `fail()`，OPTIONS 走 `sendRaw`；写端点 204 → 200 + `data:null`；`save` 在 `data` 回裸 GUID；
  新增 `GET auth/me`、`/seed-assets/` 测试资产；组织声明（employeeId / topDeptId / deptId）进 token 缓存。
- 文档：`ExtJS/README.md`（桩契约与端点返回形态、解包点、traceId 跨域限制、头像路径解析、4 条新踩坑）、
  `ExtJS/docs/开发路线.md`（新增 P4.23，修正 P4.21 一处过期的 problem+json 描述）、
  `Core/docs/开发进度/项目/ExtJS.md` 与 `ExtJS-完整优化规划.md`（同日记录）。

## 验证（契约桩 + 组件/DOM 探针；内置浏览器视口不可用，本轮无截图）

- 列表取数与翻页：用户 20/58 且第 3 页 18 条、分页栏"共 58 条记录"；员工 20/46；登录日志 20/64；
  操作日志 20/90；多语言 50/56；配置 11/11；字典 4/4；角色 5/5（memory 分支回归）；博客 20/30；论坛 20/24；
  聊天点「查询」后 18/69（主表按约定不自动加载）。黑名单 0/0 是桩里没有种子数据，不是链路问题。
- 错误语义：`admin/system/orgs/save` 重复编码 → `status 403` + `error.title = 组织编码已存在。`；
  `error.traceId` 为 `null`（跨域头未暴露，见回复文档）。
- 写操作：`users/save` resolve 裸 GUID；组织保存后按返回 GUID 重载树并回选中新节点（实测选中 `探针组织甲`）；
  删除端点 200 + `data:null`，Promise 正常 resolve。测试造的 `probe001` / `uireg001` / `o-probe-1` 已删回原状（用户 58、组织 5）。
- 换组织重拉：齿轮菜单 → 选另一组织 → 口令确认 → Session 组织改 `o-zs`、业务系统保留、10 个业务页签收成 1 个并按原路由重开；
  回切后顶栏姓名仍在。
- 头像两态：`hui`（`avatar:null`）→ 图标 + 「系统管理员」；`user002` → `<img src=.../seed-assets/...>`，
  `naturalWidth` 64、渲染 26×26、`border-radius:50%`；`Session` 与 viewModel 两处值一致。
- 构建：`sencha app build production` EXIT=0，`build/production/Hui/app.js` 内 `data.items` 24 处、
  `data.totalCount` 23 处、`auth/me` 1 处、`_jsonReaderWrapped` 0 处。本轮只重跑 production，development 未重跑。

## 未完成

- 真实 Core Host 冒烟仍阻塞：CORS 未放行 `http://localhost:1841`、`058` 与 `032` 未在本地库执行。
- `orgs/mine` + `orgs/switch` 仍未落地，换组织继续带一次口令。
- CORS 缺 `WithExposedHeaders("X-Trace-Id")`，等 Core 侧排期；前端不造兜底。
- 桩的黑名单无种子数据，那条分支留待真实 Host 或补桩数据后再验。
