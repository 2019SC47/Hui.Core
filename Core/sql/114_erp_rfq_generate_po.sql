-- ERP RFQ award to purchase-order generation idempotency.

create table if not exists erp_inquiry_po_generation (
    command_id uuid primary key,
    inquiry_id uuid not null,
    award_revision integer not null,
    created_by uuid not null,
    created_at timestamptz not null
);

create unique index if not exists uk_erp_inquiry_po_generation_award
    on erp_inquiry_po_generation (inquiry_id, award_revision);

create table if not exists erp_inquiry_po_generation_order (
    command_id uuid not null,
    order_id uuid not null,
    sort integer not null,
    primary key (command_id, order_id)
);

create unique index if not exists uk_erp_inquiry_po_generation_order
    on erp_inquiry_po_generation_order (order_id);
