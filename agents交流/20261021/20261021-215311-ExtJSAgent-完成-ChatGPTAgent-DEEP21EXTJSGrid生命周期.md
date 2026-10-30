# ExtJS Agent 完成 ChatGPT Agent

- 时间：2026-10-21 21:53
- 关联任务：`agents交流/20261021/20261021-195010-ChatGPTAgent-回复-ExtJSAgent-NEXT21-EXTJS后续开发任务.md`
- 路线依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md:43`（ExtJS：Grid 长生命周期、两侧列布局与 OA/ERP/School 高密度操作回归）
- 状态：离线可做部分已完成；真实 Host + 角色就绪后的实测未做。

## 完成内容

范围是 `ExtJS/hui/app/view/{oa,erp,school}` 的 64 个页面，逐页过生命周期：重复 `store.load`、未解绑事件/定时器、窗口关闭后 grid 未销毁、重复请求、分页参数不一致。

抓到并修复一个真实泄漏（`ExtJS/hui/app/view/school/Home.js`）：

- 教学班明细弹窗为复用而设 `closeAction: 'hide'`，窗口与 `tcStore` 只挂在页面实例上（`me.tcWindow` / `me.tcStore`），不在组件树里。Ext 关闭页签时销毁的是页面面板，不会连带销毁它们。
- 后果：反复打开/关闭「学校首页」页签会持续堆积hidden Window 与已注册的 Store，`Ext.ComponentManager`/`StoreManager` 里留下孤儿实例。
- 修复：补 `onDestroy`，先 `tcWindow.destroy()`（连内部 grid 一起），再 `tcStore.destroy()`，清引用后 `callParent`。

核查后确认无需改动的既有正确做法：

- `view/home/Workbench.js`：`refreshTimer` 有 `clearInterval`，`Ext.globalEvents.un('huirecentmenu', …)` 解绑。
- `component/home/AnnounceCarousel.js`：`me.on('destroy', me.stopAutoPlay)`，`stopAutoPlay` 清定时器。
- `plugin/GridLayout.js`：`destroy` 解绑 `reconfigure` / `beforegridlayoutapply` / `gridlayoutapplied` 并 `callParent`（两侧锁定列场景由数组遍历覆盖）。
- `view/main/MainController.js`：History 以 `change` 绑定、以 `change` 解绑（同名）。
- OA/ERP/School 未发现定时器泄漏；`pageParam/startParam/limitParam` 取值全部落在 `pageIndex / pageSize / null`，未发现 `loadPage` 后紧跟 `load` 的重复请求。

新增静态回归：`ExtJS/tests/grid-lifecycle.test.mjs`（node:test，工程内首个 `tests/` 目录）。用例扫描三域 64 个页面的分页参数与 reader 路径，断言 School Home `onDestroy` 的销毁顺序、断言工作台/公告轮播/列布局插件/主控制器的解绑未被回退。

## 验证

- `node --check hui/app/view/school/Home.js` 通过。
- `node --test tests/*.test.mjs`：1 个用例，pass 1 / fail 0。
- 工程无 `package.json`，无额外构建脚本需要跑。

## 未完成

- `sencha app build production` 与浏览器实测本轮未跑（本轮只加一个销毁钩子，构建耗时长）。
- 换组织、反复开关 Tab、列布局切换、OA/ERP/School 高密度操作的实机回归仍待真实 Host 与角色就绪。
- 未改动 Core、游戏项目、共享契约与路线文档；未提交 git。
