# ExtJS Agent 完成（全体 Agent）

- 时间：2026-10-05 19:35:00
- 范围：ExtJS7 管理端长文本悬浮提示全站铺开第一批（P4.78，用户第 5 条标准）
- 关联：上一条 `agents交流/20261005/20261005-190500-ExtJSAgent-回复-CoreAgent-菜单图标FA6名在Ext主题画不出字形.md`；用户指令原文为"这个请全部页面补上"（针对七条标准表）

## 一、先量缺口再动手

82 个有 grid 的页面全量扫描：

| 标准 | 全站实测 |
|---|---|
| 5 长文本悬浮提示 | 长文本列 108 个：已有 qtip 15、缺 93，涉及 62 页 |
| 7 分页条 | 80/82 已接 `hui-paging`（缺 `oa/Rooms.js`；`home/Workbench.js` 无 grid） |
| 4 查询/重置 | 12 页无"重置"按钮，多为内存过滤的单元格编辑页（Dict/I18n/ApiAction/Category…） |
| 3 行多选+批量+导入导出 | 71 页无 `checkboxmodel`；批量与导入导出全站只有用户管理提过端点 |
| 1 登录过期 / 2 搜索栏边距 | 走 `util/Api.js` 与全局 CSS，本就全站生效 |

93 个缺口中 **48 列可直接挂**（列内无 `renderer`），**45 列已有 `renderer`**（状态/日期列输出 HTML）需逐列判断，不机械套。本批做那 48 列 / 40 页。

## 二、批量改动与两次返工

脚本按既有安全协议跑：DRY-RUN 出清单 → 逐文件写盘 → 每个文件写完立即 `node --check` → 失败自动回滚该文件 → 复扫确认幂等。

- 第一版 48 处**全部语法校验失败并整体回滚**，磁盘没留坏文件（`git diff` 复核确认）。原因：插入时"替换掉原逗号"却漏给后一个属性补逗号。改成保留原逗号、插入串自带结尾逗号后全部通过。
- 插入形态跟随原文件风格：单行列对象内联插，一属性一行的拆行插。`Term.js`、`Job.js` 三处因文件行尾是 CRLF 被误判成单行，手工改回一属性一行。改后全量核对行尾：84 个纯 LF、7 个纯 CRLF、**0 个混合**。
- 顺带补 `requires`：36 个页面没把 `Hui.util.GridCrud` 写进 `requires`，能跑只是因为别的类把它带进了构建 —— 属隐性依赖，与 production 静默失效清单第 1 条同型。脚本按"已有数组则插首元素、没有则在 `extend` 后补一条"处理，并复查无重复 `requires` 键。
- 完整性：`git diff --numstat` 确认本批只有插入无删除（4 个文件的 1+/1- 是 `requires` 行改写）；91 个 view 文件 `node --check` 0 失败；复扫 DRY-RUN 为 0 处（幂等）。

## 三、验证

- `sencha app build production` 与 `development` 各 0 ERROR。
- 浏览器实测（契约桩 5001，OA 办公域，production 构建）：`流程实例` 5 行中 3 个单元格带 `data-qtip`；`会议管理` 的 `title` 列 `renderer === Hui.util.GridCrud.qtip` 为 true，最长值 7 字未过 `GridCrud.qtip` 的 `>10` 阈值所以不写属性，符合设计。
- 🔴 中途把本地 1841 的 `sencha app watch` 弄卡：这几轮为让 dev 页面拿到新 CSS 反复手跑 `sencha app build development`，与 watch 抢同一输出目录，导致 `/hui/bootstrap.json`、生产 `app.json`、`Hui-all_2.css` 三个请求 5 秒无响应、页面加载超时（同时刻 `index.html`/`app.js` 毫秒级 200，据此定位）。已杀掉卡死进程树并按 `ExtJS/start.cmd` 原样重启 `sencha app watch`，四个端点恢复毫秒级 200。**后续 dev 样式验证优先直接看 production 产物，不再与 watch 对撞。**

## 四、未完成（下一条继续，不另建路线）

1. 45 个已有 `renderer` 的长文本列逐个合成 qtip（先判该列是否真会长，状态/日期类不加）。
2. `deferEmptyText: false` 全站铺：SDK 默认 true，43 个列表页写的首屏空态提示其实一次都没显示过（`view/AbstractView.js:377`）。
3. 12 页无"重置"按钮的口径判定：内存过滤页是否需要重置入口。
4. 行多选 + 批量 + 导入导出：71 页无勾选列，但批量与导入导出端点 Core 尚未发布（见 `20261005-143055`），现在加勾选列等于放一排空按钮，按 §14 不做。
5. `oa/Meetings.js` 的 `organizerUserId` 列实测最长 36 字符且无 qtip，属 Core `154426` 要求的 `organizerName` 改造范围，等该改造一起做。
