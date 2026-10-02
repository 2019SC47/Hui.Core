-- ERP 实际付款与应付分摊。首版记录线下/模拟付款事实，不接银企直联。
create table erp_payment (
    id uuid primary key,
    org_id uuid not null,
    payment_no varchar(50) not null,
    request_id uuid null,
    supplier_id uuid not null,
    currency_code varchar(3) not null,
    amount numeric(20,2) not null,
    paid_at timestamptz not null,
    channel varchar(32) not null,
    reference_no varchar(100) not null,
    status varchar(20) not null default 'POSTED',
    command_id uuid not null,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_erp_payment_no on erp_payment(org_id, payment_no);
create unique index uk_erp_payment_command on erp_payment(org_id, command_id);
create unique index uk_erp_payment_reference on erp_payment(org_id, channel, reference_no);
create index ix_erp_payment_request on erp_payment(org_id, request_id, paid_at desc) where request_id is not null;
create index ix_erp_payment_supplier on erp_payment(org_id, supplier_id, paid_at desc);

create table erp_payment_allocation (
    payment_id uuid not null,
    payable_id uuid not null,
    amount numeric(20,2) not null,
    primary key(payment_id, payable_id)
);
create index ix_erp_payment_allocation_payable on erp_payment_allocation(payable_id, payment_id);
