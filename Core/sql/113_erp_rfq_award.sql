-- ERP RFQ comparison award facts and idempotent award commands.

create table if not exists erp_inquiry_award (
    id uuid primary key,
    inquiry_id uuid not null,
    award_revision integer not null,
    inquiry_item_id uuid not null,
    quotation_id uuid not null,
    quotation_item_id uuid not null,
    supplier_id uuid not null,
    currency_id uuid not null,
    awarded_qty numeric(18, 4) not null,
    unit_price numeric(18, 4) not null,
    tax_rate numeric(8, 4) not null,
    delivery_date date null,
    created_by uuid not null,
    created_at timestamptz not null
);

create unique index if not exists uk_erp_inquiry_award_revision_quote_item
    on erp_inquiry_award (inquiry_id, award_revision, quotation_item_id);
create index if not exists ix_erp_inquiry_award_item_revision
    on erp_inquiry_award (inquiry_item_id, award_revision desc);
create index if not exists ix_erp_inquiry_award_supplier_revision
    on erp_inquiry_award (supplier_id, award_revision desc);

create table if not exists erp_inquiry_award_command (
    command_id uuid primary key,
    inquiry_id uuid not null,
    source_revision integer not null,
    result_revision integer not null,
    payload_hash varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null
);

create index if not exists ix_erp_inquiry_award_command_inquiry_revision
    on erp_inquiry_award_command (inquiry_id, result_revision desc);
