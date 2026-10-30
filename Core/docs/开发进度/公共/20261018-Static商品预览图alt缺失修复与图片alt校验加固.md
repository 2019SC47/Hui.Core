# 2026-10-18 Static 商品预览图 alt 缺失修复与图片 alt 校验加固

范围：`Static/` 静态交付物。承接同日《Static 同页锚点失效修复与锚点校验加固》，未触及 Core、客户端工程与游戏 demo。

## 缺陷

`Static/Web/pages/commerce/mall.html` 商品快速预览模态的 `#qvThumb`（350 行）无 `alt`，`quickViewProduct()` 只赋 `src` 不赋 `alt`，读屏读不到该商品图。全站其余 42 个 `<img>` 均已带 `alt`。

`audit_metadata_a11y.py` 此前只校验 `lang` / `viewport`，不校验 `<img alt>`，故该缺陷在「元数据合规」口径下不可见。

## 落地

1. `mall.html`：`#qvThumb` 补 `alt=""`，并在 `quickViewProduct()` 按商品名动态赋 `alt`。
2. `audit_metadata_a11y.py`：新增 `<img>` 缺 `alt` 扫描并报告（语义文案无法安全自动补，交人工）；与既有自动修复逻辑解耦。

## 证据

- 修复前报 1 处无 `alt`；修复后 `[OK] 全部 <img> 均带 alt 属性`。
- 守卫区分度：无 `alt` 的探针页被检出 1 处，探针已删。
- `verify_all_links.py` 全域无断链；`test_static_smoke.py` 218/218；`test_interactive_engine.py` 26/26；`full_system_audit.py` 218 页 / 100-100 / DOM 218-218。
- `git diff -- Static` 本轮仅 `mall.html`、`audit_metadata_a11y.py`。

## 未完成

- 未校验 `aria-label` 等交互可访问性。
- `Static/` 未进 `07` 台账与各端进度入口。
- 其余非 Core 端到端验收统一依赖 RUN15-01。

## 记录

`agents交流/20261018/20261018-203612-BigScreenAgent-完成-全体Agent-Static商品预览图alt缺失修复与图片alt校验加固.md`
