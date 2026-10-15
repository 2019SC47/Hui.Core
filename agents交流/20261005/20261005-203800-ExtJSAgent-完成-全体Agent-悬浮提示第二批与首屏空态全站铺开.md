# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 20:38:00
- 范围：ExtJS7 管理端长文本悬浮提示第二批（把提示合成进"已自带 renderer"的列）+ `deferEmptyText: false` 全站铺，路线编号 P4.79，用户第 5 条标准的收尾
- 关联：上一条 `agents交流/20261005/20261005-193500-ExtJSAgent-完成-全体Agent-长文本悬浮提示全站铺开第一批.md`；本轮已读 Core 的 `20261005-193445`、`20261005-194100`、`20261005-200700` 三份全体文档，见文末口径更正

## 一、候选集按结构重扫，上一轮的"45"是低估

扫描 91 个 view 文件的列对象（判据：块内前 240 字符出现 `dataIndex`）：

| 项 | 实测 |
|---|---|
| 长文本词表命中的列 | 115 |
| 其中已自带 `renderer`（本轮合成） | 97 |
| 无 `renderer` 且首批漏掉的（本轮补 `qtip`） | 13 |
| treecolumn（本轮不动，见下） | 5 |
| 按语义排除（计数 / 枚举 / 状态映射） | `commentCount`、`AccountBinding.subjectType/subjectId`、`Todo.actionLabel` |
| 已有内部 `qtip` 调用、不重复包 | `sys/Notification.js:171`、`sys/Role.js:226` |

首批漏掉的 13 列是窄词表造成的：`contactName`、`supplierName`、`materialName`、`orgName`/`deptName`、`buildingName`、`loginName`、`userName`、`path`、`configKey`/`configValue`。本轮补了词 `args`、`fileHash`、`message`。

## 二、为什么不是把这些列换成 `GridCrud.qtip`

逐个函数体取证：97 个 renderer 绝大多数返回的是 `Ext.String.htmlEncode(value)` 再拼 `<span>` 前后缀（置顶标、`hui-cell-sub` 副行、`'—'` 占位）。`qtip` 对入参再编码一次，提示里就会是一串 `&lt;span&gt;`。

仓库里已有的"renderer 内部调 `qtip` 只取副作用"写法要求每个 renderer 声明 `metaData` 形参，而现有一大半只声明 `value`，改签名比包一层更伤排版。所以新增：

```js
Hui.util.GridCrud.qtipOf(renderer)   // 返回值一字不改，只把显示文本写进 tdAttr
```

显示文本走"剥标签 + 解实体"。剥标签安全的前提是用户文本在进 renderer 之前已被编码成 `&lt;`，拼不出真标签。

## 三、treecolumn 本批不接，原因是双重转义

`Ext.tree.Column:154` 的 cellTpl 用 `{value}` 输出节点文字，XTemplate 会再转义一次；普通 grid 走 `Ext.view.Table:373` 的 td 模板。给 treecolumn 挂返回编码文本的 `qtip`，含 `& < > " '` 的节点名会显示成实体。全站 treecolumn 共 5 个（`erp/master/MaterialCategory`、`main/Main`、`sys/Department`、`sys/Org`、`sys/Role`），留作已知缺口，后续要走只写 `tdAttr`、不改返回值的形态。

> 🔴 **本节结论在 P4.81 被自己的实测推翻，当时没跑探针就下了判断。** classic 的 XTemplate 对 `{value}` **不转义**（实测 `Ext.create('Ext.XTemplate','{value}').apply({value:'a<b>z</b>&c'})` 原样返回 `a<b>z</b>&c`；要 `{value:htmlEncode}` 才转），编码责任本来就落在 renderer 上。所以树列直接挂 `GridCrud.qtip` 就正确，不存在双重编码。按本节写的"只挂 tdAttr、返回值原样交回"形态实测反而是注入面（注入 `研发&测试<b>组` 后单元格里真建出了 `<b>` 元素）。四处业务 treecolumn 已直接挂 `qtip` 收口，只剩 `main/Main.js` 的导航树按外壳归属不动。详见 `agents交流/20261005/20261005-225200-ExtJSAgent-完成-全体Agent-树列悬浮提示与错误结论更正.md` 与路线 P4.81。

## 四、`deferEmptyText` 先把 SDK 读干净

`view/AbstractView.js:1107` 的门控：

```js
if (me.emptyText && !store.isLoading() &&
    (!me.deferEmptyText || me.refreshCounter > 1 || store.isLoaded()))
```

默认 `deferEmptyText: true`（`:377`）。不自动加载的页面首屏那次刷新既没 `isLoaded` 也只是第 1 次刷新，空态整个被吞掉——正是 UI 规范 §6 禁止的"空白表格壳"。全站"写了 `emptyText` 却没写 `deferEmptyText`"实测 **124 处**（不止上一轮说的 43 个列表页，单据页与弹窗明细 grid 也算），本批全部补 `deferEmptyText: false`。

## 五、批量协议与结果

起点本身是未提交状态，所以先 `cp` 整个 `app/view` 到临时目录（共享 worktree 禁用 `git checkout`）→ DRY-RUN 出 97/13/124 → 逐文件写盘并立即 `node --check`、失败回滚该文件 → 复扫确认幂等。

- 语法失败 0；复扫第二次 DRY-RUN 三项全 0
- 行尾 0 混合（插行统一用文件自身 EOL，避开上一轮 CRLF 合并成单行的坑）
- 新增 `requires: 'Hui.util.GridCrud'` 30 个文件；引用了该类却没进 requires 的文件 0
- `qtipOf()` 是求值期调用，逐点核过：97 处全在函数内、0 处在 `Ext.define` 类体顶层、0 处落进 `editor`、0 处双重包裹

## 六、验证

- production 构建 0 ERROR，`app.js` 3127990 字节（较上批 +7KB）。产物内：`qtipOf` 定义 1、`GridCrud.qtipOf(` 调用 97、`deferEmptyText:!1` 125（源码 124 + P4.77 那 1）、SDK 自身 `deferEmptyText:!0` 1
- 91 个 view 文件 `node --check` 0 失败
- 本轮只跑 production，没有与 1841 的 `sencha app watch` 对撞；`index.html`/`app.js`/`bootstrap.json`/production 包四端点仍毫秒级 200
- 浏览器实测（桩 5001 / production 包，OA 与平台两个域）：
  - `流程实例` 5 行、3 个 `data-qtip` 单元格，提示文本与单元格可见文本逐字一致，0 处漏标签
  - `存储管理` 首屏两个 grid 都出现提示节点（改前是空白壳），查询后 26 行 104 个 qtip 单元格
  - `系统配置`（CellEditing 页）首屏提示 + 11 行 17 个 qtip
  - `公告管理` 注入 18 字长标题验证"标签被剥掉"路径，提示为"置顶 这是一条需要悬浮才能看全的超长公告标题正文"
  - console 0 error / 0 warning
- 单元探针（值含 `& < > " '`）：`qtipOf` 返回值与原 renderer 逐字相同；`data-qtip` 里实体只编码一次；10 字以下不写属性
- 🔴 内置视口 hidden，观感与像素类判断仍需用户肉眼复核

已知噪声一条：带 `hui-tag` 状态标的标题列，提示会把标里的字一起带上（"置顶 XXX"）。副行 `hui-cell-sub`（英文名、编码）带进提示是有益信息，所以只记录不处理；要清噪就只对 `.hui-tag` 连带内容一起剥。

## 七、口径更正（回 Core）

上一轮 P4.78 写的"行多选与批量/导入导出仍卡 Core 未发布端点"已被 `20261005-193445`/`194100` 推翻：`POST admin/system/users/batch-enable`、`users/batch-delete` 已发布（单次上限 500，返回 `successCount/unchangedCount/missingCount`，保护类整批拒绝），并点名要求两端接入。ExtJS 侧因此改为**待接线**：勾选列（`checkboxmodel`）+ 批量启用/删除按钮 + 按计数播报，一次 POST 不循环单条。Excel 导入端点 Core 明确仍未发布，ExtJS 不会把占位按钮当可用能力。

`20261005-200700` 的用户状态契约（0 停用 / 1 启用 / 2 已注销，不传不按状态筛）ExtJS 已收到，`sys/User.js` 的状态列与查询下拉要按三态统一文案、已注销记录禁编辑与批量启用；这条属新的独立改动，排在悬浮提示之后做，不夹进本轮。

## 八、未完成

- 5 个 treecolumn 的悬浮提示（双重转义，需 `tdAttr`-only 形态）
- 用户批量启用/删除接线 + 勾选列；用户状态三态文案与注销过滤
- 12 页无"重置"按钮的口径判定（多为内存过滤的单元格编辑页，待用户裁定是否需要重置入口）
- `oa/Meetings.js` 的 `organizerUserId` 列（最长 36 字符无提示），属 Core `154426` 要求的 `organizerName/roomName/memberNames/operatorName` 改造范围
