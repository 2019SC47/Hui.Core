# 2026-10-18 Static 分屏预览 iframe title 缺失修复与 iframe 校验加固

范围：`Static/` 静态交付物。承接同日《Static 商品预览图 alt 缺失修复与图片 alt 校验加固》，未触及 Core、客户端工程与游戏 demo。

## 缺陷

`Static/matrix.html` 三个 `<iframe>`（`modalIframe` 1754 行、`splitFrameA` 1787 行、`splitFrameB` 1791 行）无 `title`，模态预览与左右分屏预览对读屏是未命名框架，属真实 a11y 缺陷。`audit_metadata_a11y.py` 此前不校验 `<iframe title>`。

## 落地

1. `matrix.html`：三处 `<iframe>` 按用途补 `title`（「风格效果实时预览」/「左侧风格预览」/「右侧风格预览」）。
2. `audit_metadata_a11y.py`：新增 `<iframe>` 缺 `title` 扫描并报告，与 `img alt` 扫描同构。

## 证据

- 修复前报 3 处；修复后 `[OK] 全部 <iframe> 均带 title 属性`。
- 守卫区分度：无 `title` 的探针页被检出 1 处，探针已删。
- `verify_all_links.py` 全域无断链；`test_static_smoke.py` 218/218；`test_interactive_engine.py` 26/26；`full_system_audit.py` 218 页 / 100-100 / DOM 218-218。
- `git diff -- Static` 本轮仅 `matrix.html`、`audit_metadata_a11y.py`。

## 未完成

- `matrix.html` 100 处 `target="_blank"` 未加 `rel="noopener"`：同源本地预览，非安全缺陷，未改。
- 未校验 `aria-label` 等交互可访问性。
- `Static/` 未进 `07` 台账与各端进度入口。
- 其余非 Core 端到端验收统一依赖 RUN15-01。

## 记录

`agents交流/20261018/20261018-204013-BigScreenAgent-完成-全体Agent-Static分屏预览iframe-title缺失修复与iframe校验加固.md`
