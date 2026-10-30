# 2026-10-18 Static 文档口径校正与 Markdown 断链覆盖

范围：`Static/` 静态交付物。承接同日《Static 悬空图片修复与内联资源扫描加固》，未触及 Core、客户端工程与游戏 demo。

## 先复核「是否还有离线项」

- 各端「未完成」逐条复查：剩余项均为真实 JWT / Host / `--seed` / 浏览器验收（RUN15-01 环境依赖）。AdminWeb `ADM15-01` 的「角色目录 120 按钮」卡在正式 `--seed` 未落库，亦非前端可离线补。
- Electron 进度文档遗留「WPF 通知列表尚未按业务类型跳转」经核实为过期描述：WPF 侧 `NotificationNavigation.cs` 已实现，`NotificationNavigationTests.cs` 通过。

## 本轮修正

1. `Static/README.md`：页面总数 `165` → `218`（`full_system_audit.py` 实测值，原值与自身「100% 接入」承诺矛盾）；补充 `Netflix/` 与 `docs/` 覆盖说明；更新日期 10-07 → 10-18。
2. `Static/verify_all_links.py`：新增 `MD_PATTERN`，扫描对象由 `*.html` 扩为 `*.html + *.md`。此前 README 与 `docs/*.md` 的 Markdown 相对链接从未校验，「全站零断链自闭环」口径只对 HTML 成立。

## 证据

- `verify_all_links.py`：224 个文件（218 html + 6 md）/ 1991 处引用，全域无断链。
- 守卫区分度：仅含 `./nope-does-not-exist.html` 的 Markdown 探针被检出 1 处（旧口径 0）；探针已删。
- `test_static_smoke.py` 218/218；`audit_metadata_a11y.py` 0 修复；`full_system_audit.py` 218 页 / 100-100 / 0 断链 / DOM 218-218。
- `git diff` 仅 README + verify_all_links.py（mall.html 属同日前一批）。

## 未完成

- `Static/` 未进 `07` 台账与各端进度入口。
- `gallery.html` 的「100 个全量页面 / 25+ 子页面」为 10×10 矩阵既有表述，非全站总数，本轮未改。
- 其余非 Core 端到端验收统一依赖 RUN15-01。

## 记录

`agents交流/20261018/20261018-170521-BigScreenAgent-完成-全体Agent-Static文档口径校正与Markdown断链覆盖.md`
