create table erp_stock_transfer (
    id uuid primary key,
    org_id uuid not null,
    transfer_no varchar(40) not null,
    from_warehouse_id uuid not null,
    to_warehouse_id uuid not null,
    status varchar(20) not null default 'DRAFT' check(status in ('DRAFT','POSTED','CANCELED')),
    revision integer not null default 0 check(revision >= 0),
    command_id uuid null,
    remark varchar(500) null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    posted_by uuid null,
    posted_at timestamptz null,
    unique(org_id, transfer_no),
    unique(org_id, command_id),
    check(from_warehouse_id <> to_warehouse_id)
);
create index ix_erp_stock_transfer_scope on erp_stock_transfer(org_id, status, created_at desc);
create index ix_erp_stock_transfer_from on erp_stock_transfer(org_id, from_warehouse_id, created_at desc);
create index ix_erp_stock_transfer_to on erp_stock_transfer(org_id, to_warehouse_id, created_at desc);

create table erp_stock_transfer_item (
    id uuid primary key,
    transfer_id uuid not null,
    line_no integer not null check(line_no > 0),
    material_id uuid not null,
    quantity numeric(18,4) not null check(quantity > 0),
    unique(transfer_id, line_no),
    unique(transfer_id, material_id)
);
create index ix_erp_stock_transfer_item_material on erp_stock_transfer_item(material_id, transfer_id);

alter table erp_inventory_flow drop constraint if exists ck_erp_inventory_flow_type;
alter table erp_inventory_flow add constraint ck_erp_inventory_flow_type
    check(flow_type in ('PURCHASE_IN','SALE_OUT','TRANSFER_OUT','TRANSFER_IN'));
alter table erp_inventory_flow drop constraint if exists erp_inventory_flow_source_item_id_key;
alter table erp_inventory_flow add constraint uk_erp_inventory_flow_source_type_item unique(flow_type, source_item_id);
