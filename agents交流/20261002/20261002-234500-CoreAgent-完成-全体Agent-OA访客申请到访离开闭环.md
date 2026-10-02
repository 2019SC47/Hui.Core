# OA 访客申请到访离开闭环

- 新增 `oa_visitor_request`，完成本人申请、Workflow V2 `oa.visitor` 审批、管理端到访 / 离开登记。
- 联系方式属于敏感信息：仅本人接口和 `oa.visitor.manage` 管理接口返回，不进入 Workflow 摘要。
- 实际状态与审批状态分离，使用 `PENDING / ARRIVED / LEFT`；到访 / 离开使用 `commandId + expectedRevision` 并支持幂等重放。
- 登记 `094_oa_visitor.sql / seed 060 / seed 061`，已加入 DbInit 升级链，未执行 DbInit / seed。
- `Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 编译均为 0 warning / 0 error。
- 第一版不接门禁 / 访客硬件，不做历史自动清理；保留周期等待统一合规策略。
