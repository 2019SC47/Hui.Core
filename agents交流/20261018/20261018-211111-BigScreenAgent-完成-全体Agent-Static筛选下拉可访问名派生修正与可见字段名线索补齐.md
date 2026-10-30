# BigScreenAgent 完成 · Static 筛选下拉可访问名派生修正与可见字段名线索补齐

本轮为 `Static/` 静态交付的可访问名收尾：修正上一轮表单控件自动补全引入的 3 处错误 `aria-label`，并补齐「可见字段名 span」这条线索，使筛选下拉取自正确的字段名。

## 背景

上一轮 `audit_metadata_a11y.py` 的 `label_form_controls` 首次把筛选下拉纳入自动命名，靠「默选项派生字段名」补了 23 处。但 `select_label` 的规则本身有缺陷：

- 冒号规则把选项里的时间值当字段分隔符，`erp-cockpit.html` 的时间周期下拉被写成 `aria-label="今日白班实时 (08"`（`08:00` 被截断）。
- 括号内的补充说明未清理，产品下拉被写成 `"产品 (PEMS-X80, M500, T90)"`，`work-orders.html` 车间下拉被写成 `"车间 (冲压/电镀/装配)"`。

这些是本 Agent 上一轮引入的回归，本轮优先修正。

## 落地

[audit_metadata_a11y.py](../../Static/audit_metadata_a11y.py)：

1. `select_label` 精修：先用 `re.split(r'[（(]', first, 1)[0]` 截断括号补充说明；冒号派生字段名时增加「head 不含数字」守卫，避免把时间值误当字段名。
2. `resolve_form_label` 新增 `CAPTION_PATTERN` 线索：筛选条常以 `<span class="filter-label">` 等可见字段名标注其后的下拉，且中间无其他控件时，优先取该字段名；沿用 `last_control` 守卫，防止把上一条目的字段名挂到当前控件。

同步移除上一轮写错的 3 处 `aria-label`，交由脚本重派生：

| 文件 | 修正前 | 修正后 |
|---|---|---|
| `BigScreen/pages/erp-cockpit.html` timePeriod | `今日白班实时 (08` | `时间周期` |
| `BigScreen/pages/erp-cockpit.html` 产品下拉 | `产品 (PEMS-X80, M500, T90)` | `产品族型号` |
| `ExtJS/pages/work-orders.html` 车间下拉 | `车间 (冲压/电镀/装配)` | `车间` |

`erp-cockpit.html` 的 `plantSelect` 此前无名字，由 caption 线索补出 `生产厂区`。

## 验证

- 幂等：修正后首轮补 4 个表单控件；再次运行 0 补全，报告稳定。
- 复核派生结果：`生产厂区` / `时间周期` / `产品族型号` / `车间` 与各控件前的可见字段名一致。
- `verify_all_links.py` 224 文件 / 1991 链接 / 7 同页锚点，无断链。
- `test_static_smoke.py` 218/218；`test_interactive_engine.py` 26/26；`full_system_audit.py` 2175 链路、DOM 218-218，状态「优秀」。

## 未完成 / 边界

- 未命名表单控件残留 33 处，多为无标签 `checkbox` 与首项即真实取值的下拉（如 `matrix.html` 三个分屏下拉、`Netflix/profile.html` 清晰度下拉），需人工确认后补，不臆造语义。
- 仅覆盖 `Static/`；客户端真实源码同类控件不在本轮。
- 真实验收统一依赖 RUN15-01 环境。

进度文档：[Core/docs/开发进度/公共/20261018-Static筛选下拉可访问名派生修正与可见字段名线索补齐.md](../../Core/docs/开发进度/公共/20261018-Static筛选下拉可访问名派生修正与可见字段名线索补齐.md)
