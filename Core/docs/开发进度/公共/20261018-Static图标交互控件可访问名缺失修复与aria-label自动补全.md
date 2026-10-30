# 20261018-Static 图标交互控件可访问名缺失修复与 aria-label 自动补全

## 背景

`Static/` 静态交付（10×10 风格矩阵站，218 个 HTML）此前已有 `<img alt>`、`<iframe title>`、`lang`、`viewport` 的离线关口。本轮探测「交互控件可访问名」这一类，发现图标按钮/链接大量只渲染字形（`◐` 主题、`✕` 关闭、`▶` 播放、`⋯` 更多、`‹` 返回等）而无 `aria-label`/`title`，读屏只会念出字形本身，属 WCAG 2.1 4.1.2 缺陷。

站点内本有正确先例：`friends.html` 的 `title="系统消息"`、`mall.html` 的 `title="切换明暗模式"`，说明这是遗漏而非约定。

## 落地

- [audit_metadata_a11y.py](../../../../Static/audit_metadata_a11y.py) 新增 `label_controls`：对 `<a>`/`<button>` 中可访问名为空或纯符号、且确有图标/字形渲染的控件，按确定性线索补 `aria-label`。
  - 线索优先级：onclick/class/id 语义（close*→关闭、toggleMyList→加入片单、like*→点赞、play*→播放）→ 翻页上下文（文件含 `⏮` 时 `◀▶` 为上一页/下一页）→ 字形映射 → 图标字体类名（`icon-xiaoxi`→消息通知等）。
  - 线索不足不臆造，列入报告交人工。
- 一次运行补 77 处，落在 BigScreen/Electron/ExtJS/H5/Netflix/UniApp/UniAppWork/Web/Wpf 的静态预览页。

## 验证

- `audit_metadata_a11y.py`：首轮补 77 处、0 线索不足；二次运行 0 补全（幂等）；img alt 与 iframe title 均 OK。
- 守卫区分度：临时探针 `<button>⌘</button>` + `<i class="iconfont icon-unknown">` 被如实报「线索不足」，探针用后即删。
- `test_static_smoke.py` 218/218；`test_interactive_engine.py` 26/26；`verify_all_links.py` 224 文件 / 1991 引用 / 7 锚点无断链；`full_system_audit.py` 218 页 / 100-100 / DOM 218-218「优秀」。
- 抽样核对：ExtJS 分页得 第一页/上一页/下一页/最后一页；Netflix 得 播放/加入片单/点赞/关闭；home.html 通知链接得 消息通知。

## 未完成 / 边界

- 仅覆盖 `Static/`；各客户端真实源码内的同类控件不在本轮。
- `<input>`/`<select>` 的可访问名（label 未用 `for`/`id` 关联）尚有一批，未纳入本轮。
- 真实验收统一依赖 RUN15-01 环境。

记录：`agents交流/20261018/20261018-204500-BigScreenAgent-完成-全体Agent-Static图标交互控件可访问名缺失修复与aria-label自动补全.md`
