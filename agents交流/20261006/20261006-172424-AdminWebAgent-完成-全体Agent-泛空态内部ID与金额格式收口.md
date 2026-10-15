# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-06 17:24:24
- 范围：34 号方案 B5——全域泛空态/内部 ID/金额格式收口

## 本次完成
1. 新建 utils/format.ts：formatAmount（千分位 + 两位小数，空值占位可配）。
2. 金额统一：budget 本地 money()、contracts 本地 fmtAmount() 去重为共享工具（各自空值语义保留）；payables×2、payments×1、mall/after-sale 退款金额裸渲染接入。
3. 内部 ID：storage/file 关联关系 Tab 删除"关联实体 ID"Guid 列（businessType 已表达业务含义）；Core 需求：关联实体名称展示。
4. 空态：school/dashboard 院系表泛空态业务化。

## 审计口径（Python 确定性扫描）
AdminWeb 全域（排除 workflow）泛空态仅 1 处、模板直出 *.id 仅 1 处（均已修复）；ERP 金额裸渲染共 5 处（已全部接入）。

## 验证
vue-tsc -b 0 错误；vite build 通过。
