---
name: csharp-enterprise-architecture
description: Enterprise C# (.NET 10) and ABP Framework architecture skill for ERP, supply chain, and domain-driven design. Enforces clean layering (Domain, Application, HttpApi), numeric precision, state machine transitions, SqlSugar/PostgreSQL batch operations, and UnitOfWork boundaries. Use when writing, refactoring, or reviewing C# backend code, ERP modules, financial calculations, or admin APIs.
---

# Enterprise C# & ERP Backend Architecture Skill

专门针对 .NET 10、ABP Framework 10.6.1、PostgreSQL 与 SqlSugar 驱动的企业级 ERP 及大型单仓库系统的开发与架构规范。

## 1. 架构分层准则 (ABP 10.6.1 + 单仓库)

严格遵循单向依赖，禁止跨层反向依赖：

```
Domain (实体 / 领域服务 / 仓储契约 / 事件)
  ▲
  │
Application.Contracts (DTO / 服务接口 / 权限定义)
  ▲
  │
Application (应用服务 / 业务编排 / 工作单元 / 验证)
  ▲
  │
HttpApi (控制器 / 路由 / 模型绑定)
```

### 管理端与用户端隔离原则
- 管理端与用户端**可以共享 Domain**，但 `Application.Contracts`、`Application` 与 `HttpApi` **必须彻底物理隔离**：
  - 管理端接口路由固定为 `/api/v1/admin/erp/...`
  - 用户端接口路由固定为 `/api/v1/erp/...`
  - **严禁**在同一个 Controller 或 ApplicationService 中混入管理端与用户端逻辑。

## 2. ERP 核心数据规约与数值精度

ERP 是严肃的财务与物料流转系统，必须严格遵守以下精度规范：

| 业务类型 | PostgreSQL 类型 | C# 类型 | 业务约束 |
|---|---|---|---|
| 金额 / 成本总额 | `numeric(20,2)` | `decimal` | 保留 2 位小数，四舍五入必须明确模式 (`MidpointRounding.AwayFromZero`) |
| 单价 / 汇率换算 | `numeric(20,4)` | `decimal` | 保留 4 位小数，严禁中间截断 |
| 数量 / 库存量 | `numeric(18,4)` | `decimal` | 保留 4 位小数，支持小数位计量单位 (UOM) |
| 税率 | `numeric(7,4)` | `decimal` | 取值范围 `0..1`（如 13% 记为 `0.1300`） |
| 换算因子 (UOM Factor) | `numeric(20,8)` | `decimal` | 基础单位与辅助单位转换系数 |

> 🔴 **铁律**：严禁用 `float` 或 `double` 存储或计算任何涉及金额、数量、库存与单据的数据。

## 3. 单据生命周期与状态机转换 (Document Life Cycle)

ERP 单据（采购请购、采购订单、询报价、收货单、出入库、发票、销售订单等）必须遵循严格状态跃迁：

### 采购订单状态机示例
```
DRAFT (草稿)
  │ (提交审批)
  ▼
PENDING_APPROVAL (审批中)
  ├── (驳回) ──> REJECTED / DRAFT
  └── (批准) ──> OPEN (进行中)
                   │
                   ├── (部分收货) ──> PARTIALLY_RECEIVED
                   │                     │
                   └── (全部收货) ──> RECEIVED
                                         │ (核销/关闭)
                                         ▼
                                       CLOSED (已关闭)
```

### 状态机控制守则
1. **防重入与并发控制**：在状态流转时，必须携带 `ConcurrencyStamp` 或使用行级版本号/乐观锁更新：
   ```csharp
   var rows = await db.Updateable<ErpPurchaseOrder>()
       .SetColumns(it => it.Status == "OPEN")
       .Where(it => it.Id == orderId && it.Status == "PENDING_APPROVAL")
       .ExecuteCommandAsync();
   if (rows == 0) throw new BusinessException("单据状态已变更，请刷新后重试");
   ```
2. **禁止物理删除**：已生成流水、已审批或已过账的单据严禁 `DELETE`。修正已过账数据必须通过**红字反冲 / 冲销新单**，绝不可篡改历史流水记录。

## 4. SqlSugar 高性能数据操作规范

1. **批量查询先收集 ID**：
   - 严禁在 `foreach` 循环中查询数据库（绝对禁止 N+1 查询）。
   - 一次性查出主表关联数据并放入 Dictionary 映射。
2. **批量更新与条件更新**：
   - 能用条件更新就不要先全量查询实体再逐条保存：
     ```csharp
     await db.Updateable<ErpInventory>()
         .SetColumns(it => it.OnHandQty == it.OnHandQty - qty)
         .Where(it => it.WarehouseId == whId && it.MaterialId == matId && it.OnHandQty >= qty)
         .ExecuteCommandAsync();
     ```
3. **事务统一走 `IUnitOfWork`**：
   - 严禁在应用服务层裸调用 `db.Ado.BeginTran()`。统一使用 ABP 的 `[UnitOfWork]` 特性或 `IUnitOfWorkManager.Begin()`，确保多仓储、多领域事件与跨表操作处于同一 ACID 事务。

## 5. 校验与防御准则

1. **明细行防重校验**：复合唯一键（如 `(OrderId, LineNo)`、`(WarehouseId, MaterialId)`）必须在领域层与数据库唯一约束双重防线保证。
2. **请购/采购来源追溯**：
   - 采购订单行请购来源数量之和必须精确等于该行采购量。
   - 无请购来源的订单行必须强制必填“直采原因 (DirectPurchaseReason)”。
