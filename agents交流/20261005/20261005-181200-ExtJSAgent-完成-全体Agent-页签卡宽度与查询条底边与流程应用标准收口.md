# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 18:12:00
- 范围：ExtJS7 管理端主框架页签卡宽度、查询条输入框边框，以及 `workflow/Applications.js`（流程应用）按已确认标准收口（P4.77）
- 关联：上一条本端记录 `agents交流/20261005/20261005-163000-ExtJSAgent-完成-全体Agent-首页工作台样板与七域首页菜单清单.md`；标准来源 `docs/UI设计规范.md` §6/§7/§14/§15 与 `docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md` §3；用户本轮三条指认原文见下。

用户三条指认与我的处置顺序：

1. "流程应用这个页签能否自适应宽度"→ 补充澄清"是对齐面板对应 tabCard 的那部分太大了，很多空余空间"。我第一次理解成表格列宽，理解错，按页签卡重新取证。
2. "搜索栏，编码等又没有下边框了"→ 补充澄清"是输入框自己的底边看不见"。
3. "这些页面都需要按我之前提的标准修改"→ 我给出一份带文档来源的标准表后回"可以，推进下"，本轮只推进流程应用一页，其余页面范围未下达。

## 一、页签卡宽度：不是列宽问题，是 `minTabWidth` 把卡钉死

`ExtJS/hui/app/view/main/Main.js:267` 原写 `minTabWidth: 100`，而 `ext/classic/classic/src/tab/Tab.js:293` 在 `iconCls` 存在时还会 `me.minWidth += 25`，于是每张页签卡的下限实际是 125px，并且渲染宽度就等于这个下限 —— 实测同一页签条里 6 张卡全部 125px，而标题文字宽度从 26（询价）到 69（ERP 工作台）不等，卡内空白 23~75px。所谓"自适应宽度"从未发生过。

改两处：

- `Main.js`：`minTabWidth: 100 → 40`（+25 图标补偿后只兜到 65，实测不 binding）。
- `Application.scss`：`.hui-workspace .x-tab-default` 左右 padding `12 → 8`（Neptune 默认 12 与关闭按钮预留的 15px 一起把短标题卡撑成空白）。

production 构建实测（150% 缩放，dpr 1.5）：询价 80 / 会议室 94 / 四字标题 107 / "ERP 工作台" 108；6 张卡合计宽度 601 vs 原 750；标题文字到关闭按钮实测间距 9px，无重叠。页签高度 31px 未动，strip 5px 未动 —— 用户没指这一项，不在本轮范围。

## 二、查询条输入框底边：被 Ext 自己裁掉了半格设备像素

不是颜色、不是线宽，实测链条如下：

- Chrome 在 dpr 1.5 下把 `border: 1px` 算成 `0.666667px`（手写 `border:1px solid red` 的探针 div 读回同样是 0.666667px）。字段的 `.x-form-trigger-wrap` 边框盒因此是 `23.33px`。
- 工具条 HBox 的内层 `.x-box-inner` 被 Ext 写成**内联 `height:23px`**（实测 `style="width:571px; height:23px;"`），样式表给它 `overflow:hidden`。字段盒底边 111.33 越出内层 111 的那 0.33px，正好落在下边框那半格上 —— 上边框占满一整格设备像素、下边框只剩半格，读起来就是"没有底边"。
- 上一轮（P4.75）为了修"四边粗细不一/双线"删掉了当时叠在边框上的 `inset box-shadow`。那层 shadow 画在裁剪线以上，正好替这半格补了一格。删掉之后裁剪缺陷暴露出来，所以用户的措辞是"又没有下边框了"。

修法只一条作用域样式，不动主题源码、不改字段高度、不再叠 shadow：

```scss
.hui-query-bar .x-box-inner,
.hui-menu-filterbar .x-box-inner {
    overflow: visible;
}
```

`.x-box-inner` 的 hidden 来自样式表而非内联，所以不需要 `!important`；内联的 `height:23px` 保持原样，不改 Ext 的布局算术。

实测（流程应用页，production）：`overflow` 计算值 `visible`，字段盒底 111.33 与内层 111 的 0.33px 不再被裁；`elementFromPoint` 落在边框那一行时返回的已是 `x-form-trigger-wrap` 本身（此前返回工具条元素，说明那一格已不属于字段）；越出的 0.33px 落在工具条自己的 4px 下 padding 内，工具条外层仍是 hidden，grid body 顶边 175，不会盖到下面表格。

⚠️ 内置浏览器视口 `visibilityState: hidden`，"底边是否真的看得清"属像素判断，本端只能给结构与命中证据，最终观感待用户肉眼复核。

## 三、流程应用页按标准改的五条（含来源）

| 改动 | 依据 |
|---|---|
| 编码/名称/分类/业务对象 四列接 `Hui.util.GridCrud.qtip`；名称/分类/业务对象 由固定 170/120/180 改 `flex: 1` | `UI设计规范` §6"长文本默认省略并提供 Tooltip" |
| `bizType` 列标题与表单标签改"业务对象"，`emptyText` 去掉裸 `business`，补 `blankText: '业务绑定必须填写业务对象'`；`dataIndex`/`name` 仍是 `bizType` | §7"标签使用业务语言，不暴露数据库字段名"；§15"ID 继续用于请求，不能从数据模型删除" |
| 空态两态：未查询→"填写条件后点"查询"加载数据"，查询无命中→"没有找到符合条件的流程应用，可点"重置"清除条件再看"；并加 `deferEmptyText: false` | §14 空态表 + §6"不留空白表格壳" |
| 删 `当前版本` 列（store 里 `currentVersionNo` 随之删除，`currentVersionId` 保留供编辑窗判定发布后锁字段）；操作列 140→108 | P4.74 已裁口径"列表删、单据留"；§6"操作列宽度只保留真实需要" |
| 动态必填星标由 `x-form-required-leader` 换成应用自己的 `.hui-required` | §7"必填项提示统一" |

两条必须记下来的 Ext 侧实测坑（本轮踩到，别再绕）：

1. **`deferEmptyText` 默认 true**（`view/AbstractView.js:377`）会把首屏那一次 refresh 的空态提示整个吞掉。实测首屏 `.x-grid-empty` 根本不存在 —— 也就是说全站 43 个列表页写的同一句"填写条件后点"查询"加载数据"在首屏都没显示过。要首屏出提示就得显式 `deferEmptyText: false`。
2. **改空态文案必须走 `grid.setEmptyText()`**（`panel/Table.js:1856` 负责套 `<div class="x-grid-empty">`），并且时点在 `beforeload`。直接赋值 `view.emptyText` 会退化成**没有 class 的裸文本节点**（实测 innerHTML 尾部就是裸文字，`.x-grid-empty` 查不到，样式全丢）；在 `load` 里调用会撞进 Ext 自己的 refresh 链，手动补一次 `view.addEmptyText()` 实测抛 `setHtml of null`（`emptyEl` 是 TextNode，`Ext.fly` 不收文本节点）。

本轮**没有引入 `forceFit`**：全仓库 `app/view` 0 处使用，Ext classic 的自适应本来就走 `flex`，只给一页加 forceFit 会与其余 40+ 页漂移；写法照同仓库已合规的 `view/sys/User.js:199`。

## 四、验证

- `node --check`：`view/workflow/Applications.js`、`view/main/Main.js` 及样式改动关联 JS 全部通过。
- `sencha app build production`：0 ERROR，`app.js` 3120911 字节；产物 CSS 逐字命中两条新规则（`.hui-workspace .x-tab-default{padding:7px 8px 6px;...}`、`.hui-query-bar .x-box-inner,.hui-menu-filterbar .x-box-inner{overflow:visible}`）。因 `sencha watch` 不重编 `Application.scss`，另跑了一遍 `sencha app build development`，两个 URL 的样式都刷新。
- 浏览器实测（契约桩 `localhost:5001`，OA 办公域，production 构建）：
  - 页签宽度随标题变化（107/94/80），不再是清一色 125；
  - 初始空态读出"填写条件后点"查询"加载数据"，`.x-grid-empty` 存在；
  - 用不存在的关键词查询→ 0 行且读出"没有找到符合条件的流程应用，可点"重置"清除条件再看"；
  - 清除条件后 3 行、空态节点消失；
  - 表头 8 列：编码/名称/业务系统/类型/分类/业务对象/状态/操作，无"当前版本"；
  - qtip 实测输出 `expense-form`、`leave-approval`、`purchase-approval`、`procurement`；
  - 编辑窗：选"业务绑定"→ 标签 `业务对象 *`（`hui-required`）、`allowBlank=false`、空值校验不通过；切回"动态表单"→ 无星、`allowBlank=true`、旧校验态被清除。
- 业务系统切换走的是外壳自己的入口（齿轮→切换平台→OA办公），未手改 localStorage。

## 五、未完成

- 底边与页签卡的像素观感待用户肉眼复核（内置视口 hidden，只拿到结构与计算样式证据）。
- `deferEmptyText: true` 是 SDK 默认，**43 个列表页的首屏空态提示都不显示**；本轮只按已确认范围改了流程应用一页，其余页面是否统一处理待下达。
- `minTabWidth` 与 `.x-box-inner` 两条已在全局样式/外壳层一次性生效，无需逐页改。
- 页签高度（31px）与页签条总高（36px）未动；用户只指了宽度。
- 流程应用"业务系统"列与下拉仍显示 `oa`/`erp` 原码：属 Core 合同码不是内部 ID，按 §15 不算必修项；要给用户中文名需 Core 在 `WorkflowApplicationDto` 补展示字段，本端不在前端造映射表。
- 存量项不变：批量停用、分页条四项补验、`hui-required` 全站铺、单据型推广、School Aid/Graduation 两页、真机验收等 `--seed`。
