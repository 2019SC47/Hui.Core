# SqlSugar 高性能批量操作与事务规范

## 1. 禁用反模式清单
- ❌ **禁止在循环中查询**：
  ```csharp
  // 严禁此类写法
  foreach (var item in orderItems) {
      var material = await db.Queryable<ErpMaterial>().InSingleAsync(item.MaterialId);
  }
  ```
- 建议模式：先收集所有 ID，一次性获取字典：
  ```csharp
  var materialIds = orderItems.Select(x => x.MaterialId).Distinct().ToList();
  var materialDict = await db.Queryable<ErpMaterial>()
      .Where(x => materialIds.Contains(x.Id))
      .ToDictionaryAsync(x => x.Id);
  ```

## 2. 批量写入与更新
- 单批次写入控制在 1,000 ~ 3,000 行之间，避免长锁事务阻断并发。
- 优先使用 `Fastest<T>().BulkCopyAsync()` 或 `InsertRangeAsync()`。

## 3. 仓储层与 UnitOfWork
- 统一依赖 ABP 的 `IUnitOfWork` 协调生命周期。
- 多租户/多组织隔离：主表与明细表必须包含 `org_id` 租户字段，并在领域服务层强制校验上下文有效性。
