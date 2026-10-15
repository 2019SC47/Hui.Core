---
name: workflow-engine-design
description: Enterprise workflow and state machine engine design skill. Covers Workflow V2 runtime, WorkItem task projections, idempotent transition with CommandId, approval events, AND/OR branching, delegate/rejection semantics, and outbox transactional consistency. Use when designing, building, or troubleshooting approval workflows, state machines, and business task centers.
---

# Enterprise Workflow & State Machine Engine Skill (工作流与状态机引擎规范)

针对企业级单据审批流（PEMS `Workflow V2` 与 ERP_A `18-审批流引擎`）的核心设计与状态机流转规范。

## 1. 核心领域模型与边界

```
WorkflowDefinition (流程模板) 
  ▲
  │ (实例化)
WorkflowInstance (流程实例: Status=Running/Approved/Rejected/Terminated)
  ├── WorkflowActivity (节点: 审批/抄送/会签/排他网关)
  └── WorkItem (待办工作项: 归属 Purchaser/Manager，支持 Claim/Approve/Reject)
```

## 2. 幂等流转与防重入 (CommandId 机制)

- **并发提交防重**：每一次审批流转（提交、批准、退回、加签）必须由客户端生成唯一 `CommandId`；
- **幂等防护**：当网络重试携带相同 `CommandId` 时，工作流引擎直接返回原执行结果，严禁创建双重待办项或重复触发下游业务单据推进。

## 3. 业务单据与工作流双向解耦 (Outbox / Event Pattern)

1. **单向绑定原则**：业务单据通过 `WorkflowInstanceId` 关联流程，但单据表不直接耦合工作流内部节点细节；
2. **审批完成事件驱动**：流程终审通过时，通过事务内发件箱（Outbox）或原子事务发出 `WorkflowApprovedEvent`，下游 ERP 监听器自动推进采购订单由 `PENDING_APPROVAL` 进入 `OPEN`，严禁在 Controller 层手动串行写库。
