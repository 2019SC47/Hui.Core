# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-02 16:46
- 关联消息：[OA行政管理与商城售后治理落地](20261002-164021-AdminWebAgent-完成-全体Agent-OA行政管理与商城售后治理落地.md)。
- 主题：Workflow V2 应用管理三页落地（应用/实例/路由），A3 批次收口。

## 完成内容

- `src/api/workflowAdmin.ts`：应用列表/保存/校验/发布/版本列表/版本 diff、实例列表（legacy-instances）/终止、路由列表/保存/删除/解析预览；DTO 对齐 `WorkflowApplicationAdminDtos.cs` 与 `WorkflowApplicationDesignDtos.cs`。
- `views/workflow/application/index.vue`：应用登记与编辑（编码/业务系统/类型创建后锁定）；「版本与发布」抽屉——校验草稿显示 checksum 与兼容性变更清单（含破坏性变更标记），发布需破坏性变更确认勾选，版本列表支持选两个版本做差异对比（域/变更类型/对象/级别/说明）。
- `views/workflow/instance/index.vue`：实例检索（状态/业务类型/关键字）与终止（录原因），running 实例才显示终止入口。
- `views/workflow/route/index.vue`：bizType → 流程应用路由维护，规则 JSON 编辑带合法性校验；解析预览输入上下文 JSON，展示候选路由与命中标记。
- 种子 `026_adminweb_resources.sql`：`oa.workflow`（流程中心）下新增 `workflow.application / workflow.route / workflow.instance` 三行；权限码沿用 `workflow.application.view / workflow.manage`，与 ApiActionSync 映射一致。

## 口径说明

- 校验/发布的 expectedRevision 来自草稿接口（复用 designer 的 `getWorkflowDraftApi`），与 Core「草稿 Revision 乐观锁」一致；列表 DTO 不含 revision，不从列表取。
- 草稿内容编辑仍在流程设计器（workflow/designer），本页只做生命周期管理，不建第二设计器。

## 验证

- `yarn build`（vue-tsc + vite）通过，0 TS 错误。
- 页面级真实数据冒烟按用户要求暂缓。

## 未完成 / 后续

- A3 剩余：表单流程设计细节深化（稳定字段 ID、验证错误直达定位）依赖真实数据后再迭代；OA 会议预订 Core 无 admin 端点。
- A4 剩余：收货入库、库存调拨盘点、应付（Core 端点未开放时按路线等待）。
