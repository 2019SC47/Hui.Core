# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 18:30:00
- 范围：ExtJS7 管理端顶栏底边框、页签卡宽度二次收口（P4.77 追加，用户两条指认）
- 关联：上一条本端记录 `agents交流/20261005/20261005-181200-ExtJSAgent-完成-全体Agent-页签卡宽度与查询条底边与流程应用标准收口.md`

## 一、顶栏与下方面板之间加 1px 底边框

用户："顶部 logo 那一块和下面的面板增加一个 1px 底边框"。顶栏、导航面板头、页签条三段同为 `#1784c7`，没有分隔时糊成一片。

落地：`.hui-topbar.x-toolbar { border-bottom: 1px solid #126a9f !important; }`。必须 `!important` —— 实测 Ext 给顶栏写了内联 `style="... border-width: 0px; ..."`，与 `.hui-query-bar.x-toolbar` 是同一条规律。

实测：computed `0.666667px solid rgb(18,106,159)`（dpr 1.5 下即一格设备像素），顶栏高度仍 48px、下方页签条与导航面板头起点仍 y=48，线压在接缝上不挤布局。

## 二、页签卡宽度：先讲清"已经自适应"，再按用户选定口径收 chrome

用户追问"这个不能直接自适应宽度吗"。取证口径：`minTabWidth` 修好后文字确实已随标题长短走 —— 会议室（3 字）86.33、流程应用/公告管理（4 字）99.33，**自适应本身是生效的**；卡比文字多出的约 47px 全是与标题无关的常量 chrome：图标位 16+6、关闭按钮预留 15、左右 padding 8+8、边框 2。

要"完全贴字"只有两条路：去页签图标（实测 −22px 到 78px），或改 Ext 的 tab 模板把绝对定位的 × 挪进文字流（动框架 DOM 结构，tab 滚动与右键菜单都依赖它，不做）。用户在三个选项里选定"留图标，只收 padding 与预留"。

落地：`.hui-workspace .x-tab-default` padding `7px 8px 6px → 7px 6px 6px`；关闭按钮预留 `15 → 12`。实测 流程应用 102.33 → **99.33**、会议室 86.33，文字到 × 仍 4px、× 距卡右 2.7px，不贴脸。

⚠️ 预留那条第一版**没生效**：主题原规则是 `.x-tab-closable.x-tab-default .x-tab-button`（0-3-0），我只写 `.hui-workspace .x-tab-button`（0-2-0）压不住，实测计算值仍读回 15px；补齐类链 `.hui-workspace .x-tab-default.x-tab-closable .x-tab-button` 才生效。教训：收框架 chrome 前先 grep 产物 CSS 拿到主题那条选择器的完整类链，别按"我以为的类名"写。

## 三、验证与状态

- `sencha app build production` 与 `sencha app build development` 各 0 ERROR（`watch` 不重编 `Application.scss`，两条 URL 都要重跑）；产物 CSS 三条规则逐字命中（顶栏 border-bottom、页签 padding、`.x-tab-button` 预留）。
- 浏览器实测（契约桩 5001，OA 办公域，production 构建）：顶栏 computed 边框、页签宽度与间距、`elementFromPoint` 接缝位置。内置视口 `visibilityState: hidden`，线与卡的观感属像素判断，待用户肉眼复核。
- 未动：页签高度（31px）与页签条总高（36px）、导航面板头样式。用户上一批 7 条标准里第 3 条（用户管理导入导出/批量启用）四个动作仍为禁用，等 Core 发布端点；第 6 条（统一封装）按用户当时拍定口径停在 `GridCrud.qtip` + `batchAction`，未再抽保存/建列封装。
