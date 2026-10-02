# ERP / OA / School接口推进

2026-10-02。用户授权推进剩余接口；本批沿当前v1增加兼容能力，不整库重建。目标方案06/03/07是后续覆盖清单，下面明确本批实际交付范围。

- [x] 核对规范、现有源码、当日/历史定向交流和未闭环请求。
- [x] ERP采购收货保存/确认、入库保存/过账、库存余额/流水查询；数量与组织守卫、事务、防重复过账。
- [x] OA管理会议列表/详情/取消处置及记录，保持用户/管理分离。
- [x] School学籍异动申请/审核/撤销/历史，学籍主状态禁止从普通档案编辑绕过。
- [x] 增量SQL、权限映射与API规范：`070~072` + `seed/036` 已完成源码收口；库存页/高风险动作、OA取消、School审核权限已定稿。
- [x] 本批继续补 ERP E3：销售订单 / 发货列表详情、发货过账、移动平均成本库存扣减与 `SALE_OUT` 流水；`073_erp_sales_delivery.sql` 已注册。
- [x] 17:47 启动的 Core Host Build 已完成：0 错误、119 警告。仅覆盖本次编译时源码快照，之后新增源码不能继承此结果。
- [ ] 真实数据库迁移、负面与并发业务验证；未执行 DbInit/seed，不标记已落库。后续编译按对应批次约定执行，不重复全量 Build。
- [x] 复查当日定向交流与 Diff；H5 的网盘分享地址契约一并收口为页面 URL，新增 `074_cloud_disk_share_page_url.sql`。
- [x] OA 公文继续推进：新增草稿 / 只追加版次、显式公文号签发冻结、传阅签收与归档；`081_oa_official_document.sql` 已注册，签发 / 归档拆独立高风险权限。
- [x] ERP 合同继续推进：新增合同主档 / 只追加版本 / 指定版本签署冻结；`082_erp_contract.sql` 已注册，签署拆 `erp.contract.sign` 高风险权限。
- [x] 处理并发迁移编号冲突：保留 School Agent 的 `080_school_award_discipline.sql`，OA / ERP 顺延为 `081 / 082`，未覆盖其他 Agent 文件。
- [x] OA 用印继续推进：新增印章主数据、用户用印申请、Workflow V2 审批和管理员实际用印；审批状态与执行状态分离，`083_oa_seal.sql` / `seed/043_oa_seal_permissions.sql` 已注册。
- [x] 并发保留 School Agent 的 `084_school_aid.sql` / `seed/044_school_aid_permissions.sql`，ERP 财务顺延到 `085 / seed 045`，未覆盖 School 改动。
- [x] ERP 财务前置继续推进：新增应付台账查询、付款申请草稿 / 详情 / 提交预占 / 取消释放及 Workflow V2 Binding；不自动生成应付，不提前实现实际付款。

不改客户端源码，不替换单Workflow引擎，不删现有数据库。应付生成点、实际付款、制造、电子签章、毕业等仍按后续批次推进，不能标全部完成。本批未执行 Build / DbInit / seed。
