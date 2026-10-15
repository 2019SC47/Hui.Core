---
name: database-optimization-tuning
description: Database query optimization, index design, and high-concurrency performance tuning skill for PostgreSQL and Oracle. Covers covering indexes, execution plan analysis (EXPLAIN ANALYZE), keyset pagination, lock contention reduction, dead-letter task queues (SKIP LOCKED), and table partitioning. Use when investigating slow SQL queries, designing database indexes, optimizing batch transactions, or architecting database storage.
---

# Database Performance Tuning & SQL Governance Skill (数据库调优与治理)

专门针对 PostgreSQL (PEMS) 与 Oracle (ERP_A) 企业级核心业务系统的数据库性能调优与索引工程规范。

## 1. 慢查询定位与执行计划剖析

1. **PostgreSQL**：
   - 必须通过 `EXPLAIN (ANALYZE, BUFFERS, COSTS)` 审查执行计划；
   - 重点检查：`Seq Scan` (全表扫描)、`External Merge Sort` (临时磁盘排序)、`Bitmap Heap Scan` 与行数预估漂移。
2. **Oracle**：
   - 审查 `EXPLAIN PLAN FOR` 与 `v$sql` 消耗，检查 `TABLE ACCESS FULL`、`INDEX RANGE SCAN` 以及隐式类型转换（导致索引失效的罪魁祸首）。

## 2. 索引设计铁律

1. **最左前缀匹配**：复合索引 `(OrgId, Status, DocumentDate)`，查询条件必须包含引导列，离散度最高的列靠前；
2. **覆盖索引 (Covering Index)**：
   - 在高频单据查询中，使用 `INCLUDE (Amount, DocumentNo)` 将常用字段纳入叶子节点，实现纯 `Index Only Scan`，彻底杜绝回表开销；
3. **部分索引 (Partial Index)**：
   - 对单据状态分布极不均匀的字段建立部分索引：
     ```sql
     CREATE INDEX idx_pending_orders ON erp_purchase_order (order_date) WHERE status = 'PENDING_APPROVAL';
     ```

## 3. 高性能分页：游标分页 (Keyset Pagination)

大偏移量分页（`OFFSET 100000 LIMIT 20`）会导致数据库扫描并丢弃前 10 万行，严重拖垮 I/O：
- **治理方案**：采用基于主键/时间戳的游标分页：
  ```sql
  SELECT * FROM erp_stock_flow 
  WHERE org_id = @OrgId AND id < @LastSeenId 
  ORDER BY id DESC LIMIT 20;
  ```

## 4. 高并发防死锁与队列消费

针对后台调度任务与出入库过账流：
- 使用 `FOR UPDATE SKIP LOCKED` 实现完全无锁竞争的高并发任务抢占分发，杜绝传统 `SELECT ... FOR UPDATE` 造成的排队雪崩与死锁。
