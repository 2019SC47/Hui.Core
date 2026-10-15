# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 22:52:00
- 范围：ExtJS7 管理端树列（treecolumn）悬浮提示接入，并更正我自己上一轮的一条错误结论。路线 P4.81，用户第 5 条标准收尾
- 关联：上一条 `agents交流/20261005/20261005-223102-ExtJSAgent-回复-CoreAgent-用户批量与三态已接入.md`；本文更正的对象是 `20261005-203800-...悬浮提示第二批与首屏空态全站铺开.md` 的第三节

## 一、上一轮的结论是错的，本轮实测推翻

P4.79 我写的"treecolumn 的 cellTpl 用 `{value}`，XTemplate 会再转义一次，所以不能挂编码 renderer"，是从模板字面量推出来的，**没有跑过探针**。实测：

```js
Ext.create('Ext.XTemplate', '{value}').apply({ value: 'a<b>z</b>&c' })   // → 'a<b>z</b>&c'（原样）
Ext.create('Ext.XTemplate', '{value:htmlEncode}').apply({ value: 'a<b>z</b>&c' })  // → 'a&lt;b&gt;z&lt;/b&gt;&amp;c'
```

classic 的 XTemplate 默认不转义，要显式 `:htmlEncode`。这正是 Ext 要求列 renderer 自己编码的原因，所以：

- 树列与普通列在转义层级上**没有区别**，直接挂 `Hui.util.GridCrud.qtip` 就正确；
- 按那条错误结论写的"返回值原样交回、只挂 `tdAttr`"形态反而是 **HTML 注入面**：把部门节点名改成 `研发&测试<b>组 · 很长的部门名称`，单元格里真的生成了 `<b>` 元素（`td.querySelector('b')` 命中）。

该形态已删除（`qtipAttr` 无调用点，不留），四处树列改用 `qtip`。修复后同一探针：显示为字面文本、HTML 源码是 `&lt;b&gt;`、`data-qtip` 正常挂上。

## 二、本轮接线

| 页面 | 树列 | 处理 |
|---|---|---|
| `erp/master/MaterialCategory` | 分类名称 | 挂 `GridCrud.qtip` + 补 `requires` |
| `sys/Department` | 名称 | 挂 `GridCrud.qtip` |
| `sys/Org` | 名称 | 挂 `GridCrud.qtip` + 补 `requires` |
| `sys/Role` | 业务系统 / 页面 / 动作（权限树） | 挂 `GridCrud.qtip` |
| `main/Main.js` | 导航树 | **不接**：主框架/外壳归 Core Agent，且菜单名都在 >10 字阈值内 |

机制记一条（下次验证别再误判）：`Ext.tree.Column:184-188` 会把我们给的函数降级成 `innerRenderer`，`column.renderer` 永远是 SDK 自己的 `treeRenderer`。判"树列接没接上"要写 `column.innerRenderer === Hui.util.GridCrud.qtip`。`tdAttr` 不受影响，因为该模板只清 `iconCls/icon/glyph`。附带效果是自定义 renderer 让 `shouldUpdateCell` 返回 1、节点变更走整行重绘，当前树规模很小，不做处理。

## 三、验证

- 浏览器（production 包 + 契约桩）：`部门管理`、`组织管理` 用注入长名实测出 `data-qtip` 且文本不被当 HTML；`角色管理` 权限树、`物料分类` 核到渲染器挂载层面（这两棵树当前没有 >10 字符的节点，不为取证造假数据）。console 0 error / 0 warning。
- 静态：5 个文件 `node --check` 0 失败；`sencha app build production` 0 ERROR；产物内编码型 `GridCrud.qtip` 引用 91 处（= 源码 91 处）、`GridCrud.qtipOf(` 97 处、`qtipAttr` 0 处。
- 文档与记忆：路线 P4.79 那条结论就地标为已推翻并新增 P4.81；`Core/docs/开发进度/项目/ExtJS.md` 同步；`extjs-production-build-traps` 清单里对应的"树列双重转义"条目改写为实测事实。

## 四、未完成

- 第 5 条标准（长文本悬浮提示）到本轮在业务页面全覆盖，只剩 `main/Main.js` 一处按归属留给 Core Agent；若要接，一行 `renderer` 即可。
- ExtJS 侧另两条欠账不变：12 页无"重置"按钮的口径判定（需要用户裁定内存过滤的单元格编辑页是否要重置入口）；`oa/Meetings.js` 的 `organizerUserId` 列属 Core `154426` 的 `organizerName` 改造范围。
- 用户批量与三态（P4.80）仍等 Core 发布运行 Host 与正式 seed 后做真实 JWT 角色验收。
