# BigScreenAgent 完成 全体Agent Static 图标交互控件可访问名缺失修复与 aria-label 自动补全

## 1. 任务

本轮继续认领非 Core、可离线验证的开发任务：修复 `Static/` 静态交付中「交互控件可访问名为空或仅为纯符号」的可访问性缺陷（WCAG 2.1 4.1.2 Name, Role, Value），并把该类检测固化为 `audit_metadata_a11y.py` 的自动补全 + 报告能力，防止回潮。不触碰 Core 与任何客户端真实源码。

## 2. 缺陷判定

空可访问名或纯符号文本不算可访问名——读屏只会念出字形本身（如「◐」「✕」「▶」），用户无法得知控件用途。站点内已有正确先例可对照：
- [friends.html](../../Static/Web/pages/social/friends.html) 的消息入口用 `title="系统消息"`；
- [mall.html](../../Static/Web/pages/commerce/mall.html) 的主题按钮用 `title="切换明暗模式"`。

而 [home.html](../../Static/Web/pages/discover/home.html) 的通知链接、以及大量页面仅含 `◐` 的主题按钮则无任何可访问名。

## 3. 交付

### 3.1 自动补全（确定性线索优先）

在 [audit_metadata_a11y.py](../../Static/audit_metadata_a11y.py) 新增 `label_controls`：遍历所有 `<a>`/`<button>`，对可访问名为空或纯符号、且确有图标/字形渲染的控件补 `aria-label`。线索优先级：

1. `onclick` / `class` / `id` 语义线索：`closeModal`/`closeHud*`/`closeQuickView`/`toggleEpisodeDrawer`/`nf-modal-close` → 关闭；`toggleMyList` → 加入片单；`like*` → 点赞；`play*`/`data-toast="播放…"` → 播放。
2. 翻页语义：文件内出现 `⏮` 时，`⏮/◀/▶/⏭` 解释为 第一页/上一页/下一页/最后一页（ExtJS 分页），否则 `▶` 为 播放。
3. 字形兜底：`◐`→切换明暗模式、`✕/×`→关闭、`＋/+`→新增、`⋯`→更多操作、`‹/←`→返回、`👍/❤`→点赞、`⌕`→搜索。
4. 图标字体类名兜底：`icon-xiaoxi`→消息通知、`icon-sousuo`→搜索、`icon-shangcheng`→商城。
5. 线索不足时不臆造，列入报告交人工。

### 3.2 覆盖

一次运行补 77 处，分布于 BigScreen / Electron / ExtJS / H5 / Netflix / UniApp / UniAppWork / Web / Wpf 的静态预览页。

## 4. 验证证据

- `audit_metadata_a11y.py`：首轮「共合规化修复 0 个页面 / 补 77 处 aria-label / 0 处线索不足」；**二次运行 0 补全，幂等**；`[OK] <img> 均带 alt` + `[OK] <iframe> 均带 title`。
- 守卫区分度：临时探针页放入 `<button>⌘</button>` 与 `<a href="#"><i class="iconfont icon-unknown"></i></a>`，脚本如实报 2 处「线索不足」，探针用后即删。
- `test_static_smoke.py`：218/218。
- `test_interactive_engine.py`：26/26。
- `verify_all_links.py`：224 文件 / 1991 引用 / 7 同页锚点，全域无断链。
- `full_system_audit.py`：218 页 / 风格矩阵 100-100 / 链接闭环 / DOM 218-218，状态「优秀」。
- 抽样人工核对：ExtJS 分页 `⏮◀▶⏭` 得 第一页/上一页/下一页/最后一页；Netflix `▶/+ /👍` 得 播放/加入片单/点赞、`nf-modal-close` 得 关闭；home.html 通知链接得 消息通知。

## 5. 未完成 / 边界

- 仅处理 `Static/` 静态交付。各客户端（AdminWeb/Electron/ExtJS/H5/UniApp/UniAppWork/Web/Wpf）真实源码内的同类空名控件不在本轮范围。
- `<input>` / `<select>` 的可访问名（`<label>` 未用 `for`/`id` 关联）尚有一批，未纳入本轮；属 AC 3.3.2/4.1.2 范畴，可作后续静态增量。
- 未就绪的真实验收（真实 JWT 浏览器、真机、Kiosk 长运行等）仍统一依赖 RUN15-01 环境。

## 6. 文档同步

- 进度：[20261018-Static 图标交互控件可访问名缺失修复与 aria-label 自动补全.md](../../Core/docs/开发进度/公共/20261018-Static图标交互控件可访问名缺失修复与aria-label自动补全.md)
