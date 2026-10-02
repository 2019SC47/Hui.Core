-- 收货与库存过账首批；保持现有PO，合格收货量与正式入库量分开。
create table erp_goods_receipt (
 id uuid primary key, org_id uuid not null, receipt_no varchar(40) not null,
 purchase_order_id uuid not null, warehouse_id uuid not null, receipt_date date not null,
 status varchar(20) not null default 'DRAFT' check(status in ('DRAFT','CONFIRMED')),
 revision int not null default 0 check(revision>=0), command_id uuid null,
 created_by uuid not null, created_at timestamptz not null, confirmed_by uuid null, confirmed_at timestamptz null,
 unique(org_id,receipt_no), unique(org_id,command_id)
);
create index ix_erp_goods_receipt_scope on erp_goods_receipt(org_id,warehouse_id,created_at desc);
create table erp_goods_receipt_item (
 id uuid primary key, receipt_id uuid not null, line_no int not null check(line_no>0),
 order_item_id uuid not null, material_id uuid not null,
 arrived_qty numeric(18,4) not null check(arrived_qty>0), accepted_qty numeric(18,4) not null check(accepted_qty>=0),
 rejected_qty numeric(18,4) not null check(rejected_qty>=0), stocked_qty numeric(18,4) not null default 0,
 unit_cost numeric(20,4) not null check(unit_cost>=0), unique(receipt_id,line_no), unique(receipt_id,order_item_id),
 check(accepted_qty+rejected_qty=arrived_qty), check(stocked_qty>=0 and stocked_qty<=accepted_qty)
);
create index ix_erp_goods_receipt_item_order on erp_goods_receipt_item(order_item_id);
create table erp_stock_receipt (
 id uuid primary key, org_id uuid not null, receipt_no varchar(40) not null,
 goods_receipt_id uuid not null, warehouse_id uuid not null,
 status varchar(20) not null default 'DRAFT' check(status in ('DRAFT','POSTED')),
 revision int not null default 0 check(revision>=0), command_id uuid null,
 created_by uuid not null, created_at timestamptz not null, posted_by uuid null, posted_at timestamptz null,
 unique(org_id,receipt_no), unique(org_id,command_id)
);
create index ix_erp_stock_receipt_scope on erp_stock_receipt(org_id,warehouse_id,created_at desc);
create table erp_stock_receipt_item (
 id uuid primary key, receipt_id uuid not null, line_no int not null check(line_no>0),
 source_item_id uuid not null, material_id uuid not null, quantity numeric(18,4) not null check(quantity>0),
 unit_cost numeric(20,4) not null check(unit_cost>=0), amount numeric(20,2) not null check(amount>=0),
 unique(receipt_id,line_no), unique(receipt_id,source_item_id)
);
create table erp_inventory (
 id uuid primary key, org_id uuid not null, warehouse_id uuid not null, material_id uuid not null,
 on_hand_qty numeric(18,4) not null default 0, reserved_qty numeric(18,4) not null default 0,
 inventory_amount numeric(20,2) not null default 0 check(inventory_amount>=0),
 revision int not null default 0 check(revision>=0), updated_at timestamptz not null,
 unique(org_id,warehouse_id,material_id), check(on_hand_qty>=reserved_qty and reserved_qty>=0)
);
create table erp_inventory_flow (
 id uuid primary key, org_id uuid not null, warehouse_id uuid not null, material_id uuid not null,
 source_id uuid not null, source_item_id uuid not null unique, quantity numeric(18,4) not null check(quantity>0),
 amount numeric(20,2) not null check(amount>=0), qty_after numeric(18,4) not null check(qty_after>=0),
 amount_after numeric(20,2) not null check(amount_after>=0), command_id uuid not null,
 posted_by uuid not null, posted_at timestamptz not null
);
create index ix_erp_inventory_flow_scope on erp_inventory_flow(org_id,warehouse_id,material_id,posted_at,id);
