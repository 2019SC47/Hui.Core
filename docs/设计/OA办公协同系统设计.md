# OA 办公协同系统设计

> 2026-10-02目标补充：[OA详细方案](详细方案/03-OA详细方案.md)给出逐表字段、资源占用与v2接口；新业务直接接目标Workflow Runtime，不延续旧V1 Bridge。本文业务场景保留，结构冲突以新目标为准，尚未实施。

## 1. 定位

OA 是 PEMS 的企业内部办公协同实验场景。

主要用于测试：

- 工作台聚合。
- 平台能力复用。
- 审批。
- 日程 / 日历。
- 会议和资源预约。
- 行政资源状态机。
- 公告和数据范围。
- 企业内部协作。
- 文件传阅和公文流转。

OA 不承担 ERP 的采购、库存、生产和财务核算。

## 2. 设计方向

OA 和 School 刻意采用不同边界。

OA 可以较多复用平台能力：

- User / Auth。
- Organization / Employee。
- Menu。
- Permission。
- Workflow。
- Notification。
- Storage。
- OperationLog。
- Scheduler。

OA 自己维护 `oa_*` 业务表。

这样可以和 School 的独立 `school_*` 建模方案进行真实比较。

## 3. 第一阶段：基础办公

### OA 工作台

聚合：

- 我的待办。
- 我的已办。
- 我发起的。
- 今日事项。
- 日程。
- 公告。
- 快捷申请。
- 最近文件。

### 公告

- 草稿。
- 发布。
- 定时发布。
- 置顶。
- 附件。
- 全公司 / 指定部门 / 指定人员范围。
- 已读 / 未读。
- 阅读统计。

### 日程

- 个人日程。
- 工作日程。
- 全天 / 时间段。
- 月 / 周 / 日视图。
- 提醒。

重复日程后置。

### 会议

```text
创建会议
→ 选择参会人
→ 选择会议室
→ 冲突检查
→ 通知
→ 会议
→ 会议纪要
```

包括：

- 会议信息。
- 参会人员。
- 会议室。
- 会议纪要。
- 附件。

### 第一批审批

- 请假。
- 加班。
- 出差。
- 外出。
- 报销。

优先复用现有 Workflow，不给每种申请再造一套通用流程引擎。

## 4. 第二阶段：行政办公

### 会议室预约

- 时间段。
- 容量。
- 可用状态。
- 冲突检查。
- 预约。
- 取消。

重点测试时间区间资源占用。

### 用车

```text
车辆
→ 用车申请
→ 审批
→ 派车
→ 出车
→ 归还
```

可以记录驾驶员、目的地、时间和里程。

### 用印

- 印章台账。
- 用印申请。
- 用印文件。
- 审批。
- 使用记录。

重点测试强审计场景。

### 证照借用

- 证照。
- 借用。
- 审批。
- 归还。
- 超期提醒。

### 办公用品

- 物品。
- 轻量库存。
- 领用申请。
- 发放。

该库存模型独立于 ERP，用来比较轻量库存和 ERP 库存两种设计。

### 固定资产借用

- 资产。
- 借用人。
- 借出。
- 归还。
- 当前状态。

第一版不扩成完整 EAM / 固定资产系统。

## 5. 第三阶段：协同办公

### 工作汇报

- 日报。
- 周报。
- 月报。
- 收件人。
- 已读。
- 评论。

### OA 项目

- 项目。
- 成员。
- 进度。
- 任务。
- 截止日期。
- 评论。

只做轻量协作，不复刻 Jira。

### OA Task / Todo

OA Task 是 OA 场景内部业务对象。

它不代表恢复平台级通用 Tasks 模块。

### 知识库

- 目录。
- Markdown 文档。
- 权限。
- 搜索。
- 历史版本。

## 6. 第四阶段：公文和传阅

支持：

- 收文。
- 发文。
- 公文编号。
- 拟稿。
- 核稿。
- 签发。
- 传阅。
- 签收。
- 意见。
- 催办。
- 归档。

典型链路：

```text
文件 / 公文创建
→ 发起流转
→ 审批 / 传阅
→ 多人签收
→ 意见
→ 完成
→ 归档
```

## 7. 第一版建议表

第一阶段可按实际开发逐步增加：

- `oa_notice`
- `oa_notice_read`
- `oa_schedule`
- `oa_meeting`
- `oa_meeting_member`
- `oa_meeting_room`
- `oa_leave_request`
- `oa_overtime_request`
- `oa_trip_request`
- `oa_expense_request`
- `oa_expense_item`

第二阶段候选：

- `oa_vehicle`
- `oa_vehicle_request`
- `oa_seal`
- `oa_seal_request`
- `oa_certificate`
- `oa_certificate_borrow`
- `oa_office_item`
- `oa_office_item_stock`
- `oa_office_item_request`
- `oa_asset`
- `oa_asset_borrow`

第三 / 四阶段再增加汇报、项目、任务、知识库和公文表。

表结构在正式开发前再细化，本方案阶段不提前固定所有字段。

## 8. 页面方向

OA UI 风格偏现代企业工作台，可参考飞书、钉钉和企业微信的信息密度，但不复制具体产品。

工作台建议重点表现：

- 待办数字。
- 今日日程。
- 公告。
- 快捷申请。
- 我的申请。

管理端优先使用 AdminWeb / ExtJS。

移动审批可使用 H5 / UniApp。

## 9. 第一版暂不做

- 低代码动态表单。
- BPMN 设计器继续扩张。
- HR 招聘。
- 薪资。
- 考勤机。
- 完整财务。
- 完整固定资产系统。
- 邮件服务器。
- 视频会议系统。
- 重新开发 IM。

第一版先把工作台、公告、日程、会议和基础审批做完整。

## 10. 2026-09-26 第一轮落地状态

已开始实现 Core OA 模块。

已建立：

- `Hui.Core.OA.Domain.Shared`
- `Hui.Core.OA.Domain`
- `Hui.Core.OA.Application.Contracts`
- `Hui.Core.OA.Application`
- `Hui.Core.OA.HttpApi`
- `Hui.Core.OA.Admin.Application.Contracts`
- `Hui.Core.OA.Admin.Application`
- `Hui.Core.OA.Admin.HttpApi`

第一阶段数据库脚本：`Core/sql/056_oa_phase1.sql`。

已实现第一批接口：

- 公告读取、详情、已读。
- 公告后台草稿、发布、下线、删除、阅读人数。
- 个人日程增改删查。
- 会议室查询、可用性查询、后台维护。
- 会议创建、修改、取消、结束、成员和会议室冲突校验。

已建立申请业务表：

- `oa_leave_request`
- `oa_trip_request`
- `oa_expense_request`
- `oa_expense_item`

请假、出差、报销当前已接 Workflow V1，可正常提交、审批、驳回和撤销。Workflow V1 继续承载现有实例，不迁移在途数据。

2026-09-27 已补 Workflow V2 接入层：

```text
oa.leave
oa.trip
oa.expense
```

三类业务统一提供：

- Business Contract。
- Business Binding。
- Business Lifecycle Handler。
- 启动变量和待办摘要。
- 原生业务表单数据读取。

OA 申请继续使用 `oa_*` 原生表，不写入 `wf_form_record`。

第一版审批节点只查看业务字段，不允许审批人直接修改 OA 单据。字段 Contract 标记 `TaskEditable=false`，流程设计器如果配置节点 `edit`，Core 发布校验直接拒绝。

当前 `OaRequestService` 已通过 `OaRequestWorkflowBridge` 隔离流程调用。W2 Runtime Core 尚未完成，因此 Bridge 暂时仍调用 V1。W2 就绪后只替换 Bridge 的 Runtime 实现，不重写请假 / 出差 / 报销业务服务。

退回发起人后允许修改并重新提交。请假时长、出差金额、报销金额等会影响条件判断的数据在 V2 Contract 中标记为动态变量，后续 W2 Runtime 必须重新从 Binding 获取，不能永久使用第一次提交快照。

