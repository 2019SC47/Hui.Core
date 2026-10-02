-- 销售订单与发货过账；销售出库复用 erp_inventory / erp_inventory_flow。
create table erp_sales_order (
    id uuid primary key,
    org_id uuid not null,
    order_no varchar(40) not null,
    customer_id uuid not null,
    project_id uuid null,
    order_date date not null,
    status varchar(20) not null default 'OPEN' check(status in ('OPEN','DELIVERING','COMPLETED','CANCELED')),
    revision integer not null default 0 check(revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    unique(org_id, order_no)
);
create index ix_erp_sales_order_scope on erp_sales_order(org_id, status, created_at desc);
create index ix_erp_sales_order_customer on erp_sales_order(org_id, customer_id, created_at desc);

create table erp_sales_order_item (
    id uuid primary key,
    order_id uuid not null,
    line_no integer not null check(line_no > 0),
    material_id uuid not null,
    uom_id uuid not null,
    quantity numeric(18,4) not null check(quantity > 0),
    delivered_quantity numeric(18,4) not null default 0,
    unit_price numeric(20,4) not null check(unit_price >= 0),
    unique(order_id, line_no),
    check(delivered_quantity >= 0 and delivered_quantity <= quantity)
);
create index ix_erp_sales_order_item_material on erp_sales_order_item(material_id, order_id);

create table erp_delivery (
    id uuid primary key,
    org_id uuid not null,
    delivery_no varchar(40) not null,
    sales_order_id uuid not null,
    warehouse_id uuid not null,
    status varchar(20) not null default 'DRAFT' check(status in ('DRAFT','POSTED')),
    revision integer not null default 0 check(revision >= 0),
    command_id uuid null,
    created_by uuid not null,
    created_at timestamptz not null,
    posted_by uuid null,
    posted_at timestamptz null,
    unique(org_id, delivery_no),
    unique(org_id, command_id)
);
create index ix_erp_delivery_scope on erp_delivery(org_id, warehouse_id, created_at desc);
create index ix_erp_delivery_order on erp_delivery(org_id, sales_order_id, created_at desc);

create table erp_delivery_item (
    id uuid primary key,
    delivery_id uuid not null,
    line_no integer not null check(line_no > 0),
    sales_order_item_id uuid not null,
    material_id uuid not null,
    quantity numeric(18,4) not null check(quantity > 0),
    unique(delivery_id, line_no),
    unique(delivery_id, sales_order_item_id)
);
create index ix_erp_delivery_item_source on erp_delivery_item(sales_order_item_id);

alter table erp_inventory_flow add column flow_type varchar(30) not null default 'PURCHASE_IN';
alter table erp_inventory_flow drop constraint if exists erp_inventory_flow_quantity_check;
alter table erp_inventory_flow drop constraint if exists erp_inventory_flow_amount_check;
alter table erp_inventory_flow add constraint ck_erp_inventory_flow_quantity check(quantity <> 0);
alter table erp_inventory_flow add constraint ck_erp_inventory_flow_type check(flow_type in ('PURCHASE_IN','SALE_OUT'));
