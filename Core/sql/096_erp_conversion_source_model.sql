-- ERP 单据转换来源模型：直接来源优先，复杂多来源使用目标业务专属 Link。
-- erp_document_relation 仅用于本脚本迁移历史数据，后续由 103 删除。

alter table erp_purchase_request_item
    add column if not exists ordered_qty numeric(18,4) not null default 0;

alter table erp_inquiry_item
    add column if not exists source_request_item_id uuid null;
create index if not exists ix_erp_inquiry_item_source_request
    on erp_inquiry_item(source_request_item_id)
    where source_request_item_id is not null;

create table if not exists erp_inquiry_item_link (
    target_item_id uuid not null,
    source_request_item_id uuid not null,
    related_qty numeric(18,4) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    primary key(target_item_id, source_request_item_id)
);
create index if not exists ix_erp_inquiry_item_link_source
    on erp_inquiry_item_link(source_request_item_id, target_item_id);

alter table erp_supplier_quotation_item
    add column if not exists ordered_qty numeric(18,4) not null default 0;

alter table erp_purchase_order_item
    add column if not exists quotation_item_id uuid null;
alter table erp_purchase_order_item
    add column if not exists source_request_item_id uuid null;
create index if not exists ix_erp_purchase_order_item_quotation
    on erp_purchase_order_item(quotation_item_id)
    where quotation_item_id is not null;
create index if not exists ix_erp_purchase_order_item_source_request
    on erp_purchase_order_item(source_request_item_id)
    where source_request_item_id is not null;

create table if not exists erp_purchase_order_item_link (
    target_item_id uuid not null,
    source_request_item_id uuid not null,
    related_qty numeric(18,4) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    primary key(target_item_id, source_request_item_id)
);
create index if not exists ix_erp_purchase_order_item_link_source
    on erp_purchase_order_item_link(source_request_item_id, target_item_id);

create table if not exists erp_conversion_rule (
    code varchar(64) primary key,
    source_type varchar(50) not null,
    target_type varchar(50) not null,
    source_mode varchar(16) not null default 'DIRECT',
    allow_push boolean not null default true,
    allow_pull boolean not null default true,
    allow_split boolean not null default true,
    allow_merge boolean not null default false,
    quantity_control varchar(24) not null default 'NONE',
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index if not exists ix_erp_conversion_rule_source
    on erp_conversion_rule(source_type, enabled, sort, target_type);
create index if not exists ix_erp_conversion_rule_target
    on erp_conversion_rule(target_type, enabled, sort, source_type);

insert into erp_conversion_rule(
    code, source_type, target_type, source_mode,
    allow_push, allow_pull, allow_split, allow_merge, quantity_control,
    sort, enabled, created_at)
values
    ('PR_TO_INQUIRY', 'PURCHASE_REQUEST', 'INQUIRY', 'MIXED', true, true, true, true, 'REFERENCE_QTY', 10, true, now()),
    ('INQUIRY_TO_QUOTATION', 'INQUIRY', 'SUPPLIER_QUOTATION', 'DIRECT', true, true, true, false, 'REFERENCE_QTY', 20, true, now()),
    ('PR_TO_PO', 'PURCHASE_REQUEST', 'PURCHASE_ORDER', 'MIXED', true, true, true, true, 'CONSUME_SOURCE', 30, true, now()),
    ('QUOTATION_TO_PO', 'SUPPLIER_QUOTATION', 'PURCHASE_ORDER', 'DIRECT', true, true, true, false, 'CONSUME_SOURCE', 40, true, now()),
    ('PO_TO_GOODS_RECEIPT', 'PURCHASE_ORDER', 'GOODS_RECEIPT', 'DIRECT', true, true, true, false, 'CONSUME_SOURCE', 50, true, now()),
    ('GOODS_RECEIPT_TO_STOCK_RECEIPT', 'GOODS_RECEIPT', 'STOCK_RECEIPT', 'DIRECT', true, true, true, false, 'CONSUME_SOURCE', 60, true, now()),
    ('SALES_ORDER_TO_DELIVERY', 'SALES_ORDER', 'DELIVERY', 'DIRECT', true, true, true, false, 'CONSUME_SOURCE', 70, true, now())
on conflict (code) do update
set source_type = excluded.source_type,
    target_type = excluded.target_type,
    source_mode = excluded.source_mode,
    allow_push = excluded.allow_push,
    allow_pull = excluded.allow_pull,
    allow_split = excluded.allow_split,
    allow_merge = excluded.allow_merge,
    quantity_control = excluded.quantity_control,
    sort = excluded.sort,
    enabled = excluded.enabled,
    updated_at = now();

-- 旧全局关系回填到新模型。单一来源直接落目标明细，多来源才写专属 Link。
do $$
begin
    if to_regclass('public.erp_document_relation') is not null then
with inquiry_edge as (
    select relation.target_node_id as target_item_id,
           relation.source_node_id as source_item_id,
           coalesce(relation.related_qty, inquiry_item.quantity) as related_qty,
           relation.created_by,
           relation.created_at,
           count(*) over(partition by relation.target_node_id) as source_count
      from erp_document_relation relation
      join erp_inquiry_item inquiry_item on inquiry_item.id = relation.target_node_id
     where relation.source_node_type = 'PURCHASE_REQUEST_ITEM'
       and relation.target_node_type = 'INQUIRY_ITEM'
       and relation.voided_at is null
)
update erp_inquiry_item target
   set source_request_item_id = source.source_item_id
  from inquiry_edge source
 where source.source_count = 1
   and target.id = source.target_item_id
   and target.source_request_item_id is null;

with inquiry_edge as (
    select relation.target_node_id as target_item_id,
           relation.source_node_id as source_item_id,
           coalesce(relation.related_qty, inquiry_item.quantity) as related_qty,
           relation.created_by,
           relation.created_at,
           count(*) over(partition by relation.target_node_id) as source_count
      from erp_document_relation relation
      join erp_inquiry_item inquiry_item on inquiry_item.id = relation.target_node_id
     where relation.source_node_type = 'PURCHASE_REQUEST_ITEM'
       and relation.target_node_type = 'INQUIRY_ITEM'
       and relation.voided_at is null
)
insert into erp_inquiry_item_link(target_item_id, source_request_item_id, related_qty, created_by, created_at)
select target_item_id, source_item_id, related_qty, created_by, created_at
  from inquiry_edge
 where source_count > 1
on conflict (target_item_id, source_request_item_id) do update
set related_qty = excluded.related_qty;

with quotation_edge as (
    select distinct on (relation.target_node_id)
           relation.target_node_id as target_item_id,
           relation.source_node_id as source_item_id
      from erp_document_relation relation
     where relation.source_node_type = 'SUPPLIER_QUOTATION_ITEM'
       and relation.target_node_type = 'PURCHASE_ORDER_ITEM'
       and relation.voided_at is null
     order by relation.target_node_id, relation.created_at desc
)
update erp_purchase_order_item target
   set quotation_item_id = source.source_item_id
  from quotation_edge source
 where target.id = source.target_item_id
   and target.quotation_item_id is null;

with request_edge as (
    select relation.target_node_id as target_item_id,
           relation.source_node_id as source_item_id,
           coalesce(relation.related_qty, order_item.ordered_qty) as related_qty,
           relation.created_by,
           relation.created_at,
           count(*) over(partition by relation.target_node_id) as source_count
      from erp_document_relation relation
      join erp_purchase_order_item order_item on order_item.id = relation.target_node_id
     where relation.source_node_type = 'PURCHASE_REQUEST_ITEM'
       and relation.target_node_type = 'PURCHASE_ORDER_ITEM'
       and relation.voided_at is null
)
update erp_purchase_order_item target
   set source_request_item_id = source.source_item_id
  from request_edge source
 where source.source_count = 1
   and target.id = source.target_item_id
   and target.source_request_item_id is null;

with request_edge as (
    select relation.target_node_id as target_item_id,
           relation.source_node_id as source_item_id,
           coalesce(relation.related_qty, order_item.ordered_qty) as related_qty,
           relation.created_by,
           relation.created_at,
           count(*) over(partition by relation.target_node_id) as source_count
      from erp_document_relation relation
      join erp_purchase_order_item order_item on order_item.id = relation.target_node_id
     where relation.source_node_type = 'PURCHASE_REQUEST_ITEM'
       and relation.target_node_type = 'PURCHASE_ORDER_ITEM'
       and relation.voided_at is null
)
insert into erp_purchase_order_item_link(target_item_id, source_request_item_id, related_qty, created_by, created_at)
select target_item_id, source_item_id, related_qty, created_by, created_at
  from request_edge
 where source_count > 1
on conflict (target_item_id, source_request_item_id) do update
set related_qty = excluded.related_qty;

-- 已生效历史采购订单回填来源累计执行量，后续由审批生效点直接反写。
with used as (
    select relation.source_node_id as item_id,
           sum(coalesce(relation.related_qty, 0)) as used_qty
      from erp_document_relation relation
     where relation.source_node_type = 'PURCHASE_REQUEST_ITEM'
       and relation.target_node_type = 'PURCHASE_ORDER_ITEM'
       and relation.effective_at is not null
       and relation.voided_at is null
     group by relation.source_node_id
)
update erp_purchase_request_item item
   set ordered_qty = used.used_qty
  from used
 where item.id = used.item_id;

with used as (
    select relation.source_node_id as item_id,
           sum(coalesce(relation.related_qty, 0)) as used_qty
      from erp_document_relation relation
     where relation.source_node_type = 'SUPPLIER_QUOTATION_ITEM'
       and relation.target_node_type = 'PURCHASE_ORDER_ITEM'
       and relation.effective_at is not null
       and relation.voided_at is null
     group by relation.source_node_id
)
update erp_supplier_quotation_item item
   set ordered_qty = used.used_qty
  from used
 where item.id = used.item_id;
    end if;
end $$;
