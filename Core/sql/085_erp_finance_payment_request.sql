-- ERP 轻量应付与付款申请。应付来源生成策略由后续业务确认点决定，本迁移不自动生成应付。
create table erp_payable (
    id uuid primary key,
    org_id uuid not null,
    supplier_id uuid not null,
    source_type varchar(32) not null,
    source_id uuid not null,
    currency_code varchar(3) not null,
    original_amount numeric(20,2) not null,
    adjusted_amount numeric(20,2) not null default 0,
    paid_amount numeric(20,2) not null default 0,
    reserved_payment_amount numeric(20,2) not null default 0,
    due_date date null,
    status varchar(20) not null default 'OPEN',
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_erp_payable_source on erp_payable(org_id, source_type, source_id);
create index ix_erp_payable_supplier on erp_payable(org_id, supplier_id, status, due_date);

create table erp_payment_request (
    id uuid primary key,
    org_id uuid not null,
    document_no varchar(50) not null,
    document_date date not null,
    supplier_id uuid not null,
    currency_code varchar(3) not null,
    total_amount numeric(20,2) not null,
    status varchar(32) not null default 'DRAFT',
    execution_status varchar(20) not null default 'UNPAID',
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    closed_at timestamptz null,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_erp_payment_request_no on erp_payment_request(org_id, document_no);
create index ix_erp_payment_request_scope on erp_payment_request(org_id, status, document_date desc);
create index ix_erp_payment_request_supplier on erp_payment_request(org_id, supplier_id, execution_status, created_at desc);
create index ix_erp_payment_request_workflow on erp_payment_request(workflow_instance_id) where workflow_instance_id is not null;

create table erp_payment_request_item (
    id uuid primary key,
    request_id uuid not null,
    line_no integer not null,
    payable_id uuid not null,
    amount numeric(20,2) not null,
    unique(request_id, line_no),
    unique(request_id, payable_id)
);
create index ix_erp_payment_request_item_payable on erp_payment_request_item(payable_id, request_id);
