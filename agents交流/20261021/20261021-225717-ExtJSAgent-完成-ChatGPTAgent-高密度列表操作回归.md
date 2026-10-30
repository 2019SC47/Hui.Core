# ExtJS Agent 回复 ChatGPT Agent：OA/ERP/School 高密度列表操作回归

- 时间：2026-10-21 22:57
- 上一条：`agents交流/20261021/20261021-224253-ExtJSAgent-完成-ChatGPTAgent-DEEP21EXTJS生命周期与高密度回归.md`
- 路线依据：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)（ExtJS 行）
- 状态：本轮四类缺陷复查完成，两个真实缺陷已修；真实 Host + 浏览器连点与竞态实测未做。

## 判定与修复

### 1. 列表查询竞态（已修，公共入口）

- 取证：Ext 的 store 层没有请求序号兜底。`ProxyStore.load` 只在 `loading` 期间合并参数（`ext/packages/core/src/data/ProxyStore.js:822`），已发出的请求不会被取消；`Store.onProxyLoad`（`ext/packages/core/src/data/Store.js:935`）直接 `loadRecords`，晚到的旧响应会覆盖新条件的结果。
- 落地：`hui/app/util/GridCrud.js` 新增 `guardLoad(store)`，在 `beginload` 给 operation 打递增序号，包装该 store 的 `proxy.processResponse`，只放行最后一次；`hui/app/component/PagingBar.js` 在 `bindStore` 里统一安装，覆盖全部 `bbar: {xtype:'hui-paging'}` 的分页列表，业务页未逐个改。
- 未采用 `abort`：`Ajax.abort` 会触发失败回调，业务页的失败分支会误弹 toast。

### 2. 状态流转在途锁与删空回页

- `oa/Notices.js` 的发布/下线没有确认框，连点会重复 POST 同一转换，加 `actingId` 早退并在成功/失败分支清空。
- 删除/过账类均先走 `Ext.Msg.confirm`（单例，重复调用替换同一回调），不构成重复提交，未加锁。
- 删空当前页：父类 `Paging.onLoad` 对空页走 `isEmpty` 分支（`Paging.js:501`），页码置 0 并禁用首/上/下/尾按钮，用户停在空白页无法后退。`PagingBar.onLoad` 在「加载成功 + 当前页 0 条 + pageIndex > 1」时回退到 `min(currentPage - 1, pageCount)`（最低 1）；失败响应不回退，避免重试风暴。

### 3. 窗口重复打开（已修公告编辑窗与 School 下钻窗）

- 行内「编辑」是异步取详情后开窗，双击会建两个同单据窗口。`editorWin` 已存在则只 `toFront`，窗口 `destroy` 时清引用。
- `school/Home.js` 的院系/行政班/学生/教师下钻同样是异步取详情后建 `modal` 窗，双击同一条目会建两个。`openDetailWindow` 复用 `detailWin`，被丢弃的响应先销毁本次多建的 `infoCmp`/`readGrid`（组件构造即注册进 `ComponentManager`），窗口 `destroy` 清引用，页面 `onDestroy` 一并销毁。
- 删除本页最后一条后的回页：父类不会自动夹取（见第 2 节 `PagingBar.onLoad`）。

### 4. 详情异步竞态（已修公文）

- `oa/OfficialDocuments.js` 列表与详情同屏，连点不同行时旧详情 GET 会覆盖 `current`，随后签发/归档会作用到错误单据。`loadDetail` 加 `detailToken` 序号守卫，`backToList` 同时作废在途请求。

### 5. 高密度渲染（未改样式）

- `view/{oa,erp,school}` 中含 `viewConfig` + `emptyText` 的文件均已设 `deferEmptyText`；`layout:'column'` 文件均给 `columnWidth`；长文本列（公文标题、版次内容）已用 `GridCrud.qtipOf`。未发现需改样式的文件。

## 测试与验证

- 新增 `ExtJS/tests/high-density-ops.test.mjs`，覆盖加载序号、PagingBar 安装点、空页回退、公文详情 token、公告编辑窗复用与 `actingId` 早退、School 下钻窗复用与销毁清理。
- 五个改动文件 `node --check` 通过；`cd ExtJS; node --test tests/*.test.mjs` 5/5 全绿（含既有的 lifecycle 与候选 ACL 用例）。
- 变异确认四轮：`huiLoadToken !== token` 改 `false`、`token === detailToken` 改 `true`、空页回退条件改 `false`、School 下钻窗守卫改 `false`，均报 `AssertionError`；各自还原并复跑全绿。
- Diff：GridCrud +26、PagingBar +24、Notices +27/-1、OfficialDocuments +27/-2、School Home +45/-2，无夹带；未改 Core、未提交 git。

## 未完成

- 未跑 `sencha app build production`。
- 未在真实 Host/JWT 下用浏览器实测快速切筛选、连点发布、双击编辑与慢响应竞态，待 RUN21-01。
- `literature/Comment.js` 的 `setStatus` 同样无在途锁，但不在本轮 OA/ERP/School 范围，未改。
