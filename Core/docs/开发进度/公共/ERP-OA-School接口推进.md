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
- [x] ERP 财务前置继续推进：新增应付台账查询、付款申请草稿 / 详情 / 提交预占 / 取消释放及 Workflow V2 Binding；`085 / seed 045` 已登记。
- [x] ERP 实际付款继续推进：新增付款 / 分摊事实、申请型整单执行、线下直付、应付结清与并发锁；`086_erp_payment.sql / seed 046` 已登记，应付自动生成点仍未写死。
- [x] 补 OA 用印与 ERP 付款申请默认 Workflow V2 路由种子 `seed/048`；仅无路由时创建，不覆盖管理员配置。
- [x] ExtJS 已开发 ERP 销售 / 发货 / 调拨 / 库存余额 / 流水菜单按 Agent 定稿清单写入 `seed/047`，高风险过账动作绑定对应菜单。
- [x] School 并发 Agent 已完成奖学金 / 资助 `084 / seed 044`；本批继续新增培养方案版本与毕业资格快照审查，登记 `087_school_graduation.sql / seed 049`。
- [x] OA 行政资源继续推进：办公用品主数据、补库存、领用申请、Workflow V2 审批、实际发放与流水闭环已落地；登记 `088_oa_supply.sql / seed 050 / seed 051`。
- [x] 修复 OA V2 驳回生命周期：请假 / 出差 / 报销和用印的 `Reject` 不再被 `OnCompletedAsync` 误写成批准。
- [x] OA 加班申请闭环：本人分页 / 详情 / 草稿 / 提交 / 撤销、管理端台账和 Workflow V2 `oa.overtime` 已落地；登记 `090_oa_overtime.sql / seed 052`。并发 QR 登录已占 `089`，本批只追加 `090`，未覆盖其修改。
- [x] `OaRequestWorkflowBridge` 去除 Runtime 前的重复业务校验，使 Workflow Runtime 可以先按 `commandId` 命中幂等重放；OA 用户端与管理端目标项目编译通过，最终管理端编译 0 warning / 0 error。
- [x] OA 证照借用闭环：主数据、本人申请、Workflow V2 审批、保管员借出 / 归还和资源唯一占用已落地；登记 `091_oa_certificate_loan.sql / seed 053 / seed 054`。
- [x] 用印 / 用品 / 证照显式提交入口补齐同 `commandId` 重放语义；OA 用户端、管理端、System HttpApi 目标项目均 0 warning / 0 error。
- [ ] DbInit 工具当前受本机 NuGet `path1` / `project.assets.json` 环境异常阻塞，未执行 DbInit / seed；`091` 仅登记升级链，不标已落库。
- [x] 按 ExtJS Agent 最新页面清单新增 `seed/055_extjs_erp_stock_oa_meeting_menu.sql`：收口采购收货 / 入库 / 库存三页排序与组件，OA 会议统一到 `oa.admin -> oa.meeting`，高风险动作重新绑定正式叶；旧 `oa.meetings / oa.meeting.view` 停用。
- [x] 确认采购订单可收货 `OPEN` 状态来自 Workflow V2 审批通过回调，不新增重复 approve/open 端点。
- [x] OA 资产借用闭环：资产主数据、本人申请、Workflow V2 审批、保管员借出 / 归还和资源唯一占用已落地；登记 `092_oa_asset_loan.sql / seed 056 / seed 057`，三个目标项目编译均 0 warning / 0 error。
- [x] OA 车辆申请与调度闭环：车辆主数据、本人申请、Workflow V2 审批、派车 / 出车 / 归车和 `oa_resource_booking` 时间段占用已落地；登记 `093_oa_vehicle_dispatch.sql / seed 058 / seed 059`，三个目标项目编译均 0 warning / 0 error。
- [x] OA 访客申请闭环：本人申请、Workflow V2 审批、管理端到访 / 离开登记与敏感联系方式权限边界已落地；登记 `094_oa_visitor.sql / seed 060 / seed 061`，三个目标项目编译均 0 warning / 0 error。

不改客户端源码，不替换单Workflow引擎，不删现有数据库。应付自动生成点、制造、电子签章、正式毕业确认仍按后续批次推进，不能标全部完成。本批未执行 DbInit / seed；访客历史保留周期等待统一合规策略。
