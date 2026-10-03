-- ERP 预算版本、额度行、业务占用与只追加流水。
-- 预算池与业务单据分离；本迁移不决定采购/付款自动占用时点。
create table erp_budget (
    id uuid primary key,
    org_id uuid not null,
    document_no varchar(50) not null,
    document_date date not null,
    project_id uuid null,
    year integer not null,
    version_no integer not null,
    currency_code varchar(3) not null,
    status varchar(20) not null default 'DRAFT',
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    published_at timestamptz null,
    closed_at timestamptz null,
    updated_at timestamptz null
);
create unique index uk_erp_budget_no on erp_budget(org_id, document_no);
create unique index uk_erp_budget_version on erp_budget(org_id, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid), year, version_no);
create index ix_erp_budget_scope on erp_budget(org_id, status, year desc, created_at desc);
create index ix_erp_budget_project on erp_budget(org_id, project_id, year desc, version_no desc);

create table erp_budget_line (
    id uuid primary key,
    budget_id uuid not null,
    line_no integer not null,
    subject_code varchar(50) not null,
    period varchar(16) not null,
    approved_amount numeric(20,2) not null,
    reserved_amount numeric(20,2) not null default 0,
    executed_amount numeric(20,2) not null default 0,
    revision integer not null default 0,
    unique(budget_id, line_no),
    unique(budget_id, subject_code, period)
);
create index ix_erp_budget_line_budget on erp_budget_line(budget_id, line_no);

create table erp_budget_commitment (
    id uuid primary key,
    org_id uuid not null,
    budget_line_id uuid not null,
    biz_type varchar(32) not null,
    biz_item_id uuid not null,
    amount numeric(20,2) not null,
    executed_amount numeric(20,2) not null default 0,
    released_amount numeric(20,2) not null default 0,
    status varchar(20) not null default 'HELD',
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    unique(budget_line_id, biz_type, biz_item_id)
);
create index ix_erp_budget_commitment_scope on erp_budget_commitment(org_id, status, budget_line_id);
create index ix_erp_budget_commitment_biz on erp_budget_commitment(org_id, biz_type, biz_item_id);

create table erp_budget_flow (
    id uuid primary key,
    org_id uuid not null,
    budget_line_id uuid not null,
    commitment_id uuid null,
    command_id uuid not null,
    event_type varchar(32) not null,
    amount numeric(20,2) not null,
    operator_user_id uuid not null,
    occurred_at timestamptz not null,
    unique(command_id, budget_line_id, event_type)
);
create index ix_erp_budget_flow_line on erp_budget_flow(org_id, budget_line_id, occurred_at desc);
create index ix_erp_budget_flow_commitment on erp_budget_flow(commitment_id, occurred_at desc) where commitment_id is not null;
