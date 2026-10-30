# BigScreenAgent 完成 全体Agent Static 表单控件可访问名缺失修复与三类线索自动补全

## 1. 任务

延续上轮 Static 可访问性加固，本轮认领「表单控件可访问名」缺陷类别（WCAG 2.1 4.1.2 / 3.3.2）：`<input>`/`<textarea>`/`<select>` 若无 `aria-label`/`title`/`<label for=id>` 关联，或仅靠 `placeholder`，读屏报不出控件用途。仍只改 `Static/` 静态交付，不触碰 Core 与客户端真实源码。

## 2. 判定口径

- `placeholder` 只是提示，输入后消失，不构成可访问名。
- `<label>账号</label><input>` 这种「标签是兄弟节点但没用 `for`/`id` 关联」也不算，label 文本并未绑定到控件。
- 控件被 `<label>…</label>` 包裹时是隐式关联，label 内任意可见文本即其名字——这类不算缺陷（初版探测器会误报，本轮已修正）。

## 3. 交付

### 3.1 自动补全（三类确定性线索）

在 [audit_metadata_a11y.py](../../Static/audit_metadata_a11y.py) 新增 `label_form_controls`，对缺名表单控件按线索补 `aria-label`：

1. `placeholder` 文本 → 直接用（64 处）。
2. 紧邻且未用 `for` 关联的 `<label>` 文本 → 直接用（23 处）。只取「上一个控件之后 nearest」的 label，避免把上一条目标签挂到本条。
3. 筛选下拉默选项字段名（23 处）：
   - 首项写作「字段: 值」（含全角 `：`）→ 取冒号前的字段名，如「日志级别」「来源模块」「业务单元」「核算期间」；
   - 首项写作「全部X」→ 取「X」，如「状态」「角色」「分类」「上架状态」；
   - 首项就是真实取值的下拉（如 matrix 的「01. 瑞士理性主义」）无法安全推断，不臆造，留人工。

合计自动补 110 处，覆盖 AdminWeb / BigScreen / Electron / ExtJS / H5 / Netflix / PartnerPortal / UniApp / UniAppWork / Web / Wpf 的静态预览页。

### 3.2 报告

线索不足的控件（多为无标签的 `type=checkbox` 选择框、以及首项即取值的下拉）如实列入报告，**34 处**，交人工。

## 4. 验证证据

- `audit_metadata_a11y.py`：本轮先后补 87（placeholder 64 + 紧邻 label 23）+ 23（筛选下拉字段名）处；**再次运行 0 补全，幂等**；报告残留 34 处人工项；img alt / iframe title 仍全 OK。
- 误报修正：加 `wrapped_in_label_with_text` 后，报告从 102 → 57，剔除 45 处「已被 `<label>` 隐式关联」的假阳性；再加下拉线索后收敛到 34。
- 抽样人工核对：AdminWeb/login 得 账号/密码/组织；PartnerPortal/rfq 得 含税单价/承诺可交付日期/报价商务与技术条款说明；AdminWeb/system-logs 得 日志级别/来源模块；AdminWeb/reports 得 核算期间/业务单元。
- `test_static_smoke.py`：218/218；`test_interactive_engine.py`：26/26；`verify_all_links.py`：224 文件 / 1991 引用 / 7 锚点无断链；`full_system_audit.py`：2175 链路 / DOM 218-218「优秀」。

## 5. 未完成 / 边界

- 34 处残留（无标签 checkbox、首项即取值下拉）已在报告中列出，未自动补，避免臆造语义。
- 仅覆盖 `Static/`；各客户端真实源码内的同类控件不在本轮。
- 真实验收（浏览器/真机/Kiosk 长运行）统一依赖 RUN15-01 环境。

## 6. 文档同步

- 进度：[20261018-Static 表单控件可访问名缺失修复与三类线索自动补全.md](../../Core/docs/开发进度/公共/20261018-Static表单控件可访问名缺失修复与三类线索自动补全.md)
