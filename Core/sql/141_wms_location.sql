create table if not exists wms_location (
    id uuid primary key,
    org_id uuid not null,
    warehouse_id uuid not null,
    zone_code varchar(30) not null check (length(btrim(zone_code)) > 0),
    code varchar(50) not null check (length(btrim(code)) > 0),
    name varchar(100) not null check (length(btrim(name)) > 0),
    capacity numeric(18,4) check (capacity is null or capacity >= 0),
    enabled boolean not null default true,
    revision integer not null default 0 check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_wms_location_org_warehouse_code unique (org_id, warehouse_id, code)
);

create index if not exists ix_wms_location_org_warehouse_enabled_zone_code
    on wms_location (org_id, warehouse_id, enabled, zone_code, code, id);

create table if not exists wms_putaway_draft (
    id uuid primary key,
    org_id uuid not null,
    source_item_id uuid not null,
    receipt_id uuid not null,
    target_location_id uuid not null,
    quantity numeric(18,4) not null check (quantity > 0),
    note varchar(500),
    revision integer not null default 0 check (revision >= 0),
    command_id uuid,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_wms_putaway_draft_org_source_item unique (org_id, source_item_id)
);

create index if not exists ix_wms_putaway_draft_org_receipt
    on wms_putaway_draft (org_id, receipt_id);
