-- ERP BigScreen Snapshot 只读核对脚本。
-- 1. 先执行“组织列表”，找到目标组织 ID。
-- 2. 将下方每段 params CTE 中的全零 UUID 替换为目标 org_id。
-- 3. 本文件只有 SELECT，不写业务数据，也不属于 DbInit 注册迁移。

-- 组织列表
select id, code, name
from sys_organization
order by code;

-- 采购订单状态分布：对应 Executive.procurement.statuses。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select po.status, count(*)::int as count
from erp_purchase_order po, params p
where po.org_id = p.org_id
group by po.status
order by po.status;

-- 有效采购金额：只统计已进入执行链的订单，按币种拆分。
-- 对应 Executive.procurement.orderedAmounts / receivedAmounts，
-- 以及 SupplyChain.purchaseOrders.orderedAmounts。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select c.code as currency_code,
       coalesce(sum(i.ordered_qty * i.unit_price), 0) as ordered_amount,
       coalesce(sum(i.received_qty * i.unit_price), 0) as received_amount
from erp_purchase_order_item i
join erp_purchase_order po on po.id = i.order_id
join erp_currency c on c.id = po.currency_id
cross join params p
where po.org_id = p.org_id
  and po.status in ('OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED')
group by c.code
order by c.code;

-- 采购明细履约率：不同物料/UOM 不直接累加数量，只按明细行完成情况统计。
-- 对应 SupplyChain.purchaseOrders.totalLineCount / completedLineCount / fulfillmentRate。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
), lines as (
    select i.received_qty, i.ordered_qty
    from erp_purchase_order_item i
    join erp_purchase_order po on po.id = i.order_id
    cross join params p
    where po.org_id = p.org_id
      and po.status in ('OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED')
)
select count(*)::int as total_line_count,
       count(*) filter (where received_qty >= ordered_qty)::int as completed_line_count,
       case when count(*) = 0 then 0
            else round(count(*) filter (where received_qty >= ordered_qty)::numeric / count(*), 4)
       end as fulfillment_rate
from lines;

-- 供应链头部计数：对应 RFQ / 报价 / 采购订单卡片。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select
    (select count(*) from erp_inquiry q where q.org_id = p.org_id) as rfq_total,
    (select count(*) from erp_inquiry q where q.org_id = p.org_id and q.status = 'PUBLISHED') as rfq_published,
    (select count(*) from erp_inquiry q where q.org_id = p.org_id and q.status = 'PUBLISHED'
        and q.quote_deadline_at is not null and q.quote_deadline_at < now()) as rfq_deadline_passed,
    (select count(*) from erp_supplier_quotation q where q.org_id = p.org_id) as quotation_total,
    (select count(*) from erp_supplier_quotation q where q.org_id = p.org_id and q.status = 'SUBMITTED') as quotation_submitted,
    (select count(*) from erp_purchase_order po where po.org_id = p.org_id) as purchase_order_total,
    (select count(*) from erp_purchase_order po where po.org_id = p.org_id
        and po.status in ('OPEN', 'PARTIALLY_RECEIVED')) as purchase_order_pending,
    (select count(*) from erp_purchase_order po where po.org_id = p.org_id
        and po.status in ('OPEN', 'PARTIALLY_RECEIVED')
        and po.expected_date is not null and po.expected_date < current_date) as purchase_order_overdue
from params p;

-- 已确认收货质量：草稿收货单不进入大屏质量指标。
-- 对应 SupplyChain.receipts.receiptCount / lineCount / rejectedLineCount / cleanReceiptRate。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
), confirmed_receipts as (
    select gr.id
    from erp_goods_receipt gr, params p
    where gr.org_id = p.org_id and gr.status = 'CONFIRMED'
), receipt_lines as (
    select gri.rejected_qty
    from erp_goods_receipt_item gri
    join confirmed_receipts gr on gr.id = gri.receipt_id
)
select (select count(*)::int from confirmed_receipts) as receipt_count,
       count(*)::int as line_count,
       count(*) filter (where rejected_qty > 0)::int as rejected_line_count,
       case when count(*) = 0 then 0
            else round((count(*) - count(*) filter (where rejected_qty > 0))::numeric / count(*), 4)
       end as clean_receipt_rate
from receipt_lines;

-- 供应商排行：先按有效采购订单数排行；金额仍按币种拆分，不混币种比较。
-- 对应 SupplyChain.supplierRanking。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
), supplier_stats as (
    select po.supplier_id,
           max(po.supplier_name) as supplier_name,
           count(*)::int as order_count,
           count(*) filter (where po.status in ('OPEN', 'PARTIALLY_RECEIVED'))::int as open_order_count,
           count(*) filter (
               where po.status in ('OPEN', 'PARTIALLY_RECEIVED')
                 and po.expected_date is not null
                 and po.expected_date < current_date
           )::int as overdue_order_count
    from erp_purchase_order po, params p
    where po.org_id = p.org_id
      and po.status in ('OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED')
    group by po.supplier_id
), top_suppliers as (
    select * from supplier_stats
    order by order_count desc, supplier_id
    limit 8
), amounts as (
    select po.supplier_id,
           c.code as currency_code,
           sum(i.ordered_qty * i.unit_price) as amount
    from erp_purchase_order_item i
    join erp_purchase_order po on po.id = i.order_id
    join erp_currency c on c.id = po.currency_id
    join top_suppliers s on s.supplier_id = po.supplier_id
    cross join params p
    where po.org_id = p.org_id
      and po.status in ('OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED')
    group by po.supplier_id, c.code
)
select s.supplier_id,
       s.supplier_name,
       s.order_count,
       s.open_order_count,
       s.overdue_order_count,
       coalesce(
           jsonb_agg(
               jsonb_build_object('currencyCode', a.currency_code, 'amount', a.amount)
               order by a.currency_code
           ) filter (where a.currency_code is not null),
           '[]'::jsonb
       ) as ordered_amounts
from top_suppliers s
left join amounts a on a.supplier_id = s.supplier_id
group by s.supplier_id, s.supplier_name, s.order_count, s.open_order_count, s.overdue_order_count
order by s.order_count desc, s.supplier_id;

-- 组织级库存：同一物料跨仓汇总后判断安全库存。
-- 不输出跨物料 OnHand/Reserved 数量总和，因为不同物料/UOM 不可直接相加。
-- inventory_amount 也不作为经营 KPI：当前库存事实没有币种/汇率维度，多币种采购不能直接累加。
-- 对应 Executive.inventory.materialCount / lowStockMaterialCount。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
), inventory_by_material as (
    select i.material_id,
           sum(i.on_hand_qty) as on_hand_qty,
           sum(i.reserved_qty) as reserved_qty
    from erp_inventory i, params p
    where i.org_id = p.org_id
    group by i.material_id
), inventory_summary as (
    select count(*)::int as material_count
    from inventory_by_material
), low_stock as (
    select count(*)::int as low_stock_material_count
    from erp_material m
    cross join params p
    left join inventory_by_material i on i.material_id = m.id
    where m.org_id = p.org_id
      and m.enabled
      and m.stock_managed
      and (i.material_id is null or i.on_hand_qty - i.reserved_qty < m.safety_stock)
)
select s.material_count, l.low_stock_material_count
from inventory_summary s cross join low_stock l;

-- 销售订单状态与执行中数量。
-- 当前销售模型没有币种字段，因此 Dashboard 不暴露销售金额，避免把无币种语义的数值包装成经营 KPI。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select status, count(*)::int as count
from erp_sales_order so, params p
where so.org_id = p.org_id
group by status
order by status;

with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select count(*)::int as open_order_count
from erp_sales_order so, params p
where so.org_id = p.org_id and so.status in ('OPEN', 'DELIVERING');

-- 合同：对应 Executive.contracts。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select
    (select count(*) from erp_contract c where c.org_id = p.org_id) as contract_count,
    (select count(*) from erp_contract c where c.org_id = p.org_id and c.status = 'SIGNED') as signed_count
from params p;

with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select c.currency_code, sum(c.total_amount) as signed_amount
from erp_contract c, params p
where c.org_id = p.org_id and c.status = 'SIGNED'
group by c.currency_code
order by c.currency_code;

-- 项目：结束日期早于今天才算逾期，今天结束不提前判逾期。
-- 对应 Executive.projects。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select count(*)::int as project_count,
       count(*) filter (where enabled)::int as active_count,
       count(*) filter (where enabled and end_date is not null and end_date < current_date)::int as overdue_count
from erp_project project, params p
where project.org_id = p.org_id;

-- 财务：对应有 erp.dashboard.finance.view 权限时的 Executive/SupplyChain.finance。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select currency_code,
       sum(original_amount + adjusted_amount - paid_amount) as outstanding_payable
from erp_payable payable, params p
where payable.org_id = p.org_id
group by currency_code
order by currency_code;

with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select currency_code, sum(amount) as paid_amount
from erp_payment payment, params p
where payment.org_id = p.org_id and payment.status = 'POSTED'
group by currency_code
order by currency_code;

-- 风险日期边界辅助核对：date 字段统一按 current_date 判断。
with params as (
    select '00000000-0000-0000-0000-000000000000'::uuid as org_id
)
select
    (select count(*) from erp_project project where project.org_id = p.org_id and project.enabled
        and project.end_date is not null and project.end_date < current_date) as overdue_projects,
    (select count(*) from erp_purchase_order po where po.org_id = p.org_id
        and po.status in ('OPEN', 'PARTIALLY_RECEIVED')
        and po.expected_date is not null and po.expected_date < current_date) as overdue_purchase_orders,
    (select count(*) from erp_payable payable where payable.org_id = p.org_id and payable.status = 'OPEN'
        and payable.due_date is not null and payable.due_date < current_date) as overdue_payables
from params p;
