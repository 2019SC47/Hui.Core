-- OA 资产借用：资产主数据、审批申请和实际借还事实。
create table oa_asset (
    id uuid primary key,
    org_id uuid not null,
    asset_no varchar(50) not null,
    name varchar(100) not null,
    specification varchar(200) null,
    custodian_employee_id uuid not null,
    enabled boolean not null default true,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);
create unique index uk_oa_asset_no on oa_asset(org_id, asset_no);
create index ix_oa_asset_scope on oa_asset(org_id, enabled, asset_no);

create table oa_asset_loan (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    asset_id uuid not null,
    purpose varchar(1000) not null,
    expected_return_at timestamptz not null,
    status smallint not null default 0,
    execution_status varchar(20) not null default 'PENDING',
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    borrowed_at timestamptz null,
    borrowed_by_user_id uuid null,
    borrow_command_id uuid null,
    returned_at timestamptz null,
    returned_by_user_id uuid null,
    return_command_id uuid null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_asset_loan_no on oa_asset_loan(org_id, request_no);
create unique index uk_oa_asset_active_loan on oa_asset_loan(asset_id) where execution_status = 'BORROWED';
create unique index uk_oa_asset_borrow_command on oa_asset_loan(org_id, borrow_command_id) where borrow_command_id is not null;
create unique index uk_oa_asset_return_command on oa_asset_loan(org_id, return_command_id) where return_command_id is not null;
create index ix_oa_asset_loan_applicant on oa_asset_loan(org_id, applicant_user_id, status, created_at desc);
create index ix_oa_asset_loan_manage on oa_asset_loan(org_id, asset_id, execution_status, created_at desc);
