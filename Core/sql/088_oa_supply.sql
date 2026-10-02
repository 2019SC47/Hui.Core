-- OA 办公用品：主数据、领用申请、审批后实际发放和余额流水。
create table oa_supply (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(150) not null,
    unit varchar(20) not null,
    balance_qty numeric(18,4) not null default 0,
    enabled boolean not null default true,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);
create unique index uk_oa_supply_code on oa_supply(org_id, code);
create index ix_oa_supply_scope on oa_supply(org_id, enabled, code);

create table oa_supply_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    purpose varchar(1000) not null,
    status smallint not null default 0,
    execution_status varchar(20) not null default 'PENDING',
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    issued_by uuid null,
    issued_at timestamptz null,
    issue_command_id uuid null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_supply_request_no on oa_supply_request(org_id, request_no);
create unique index uk_oa_supply_issue_command on oa_supply_request(org_id, issue_command_id) where issue_command_id is not null;
create index ix_oa_supply_request_applicant on oa_supply_request(org_id, applicant_user_id, status, created_at desc);
create index ix_oa_supply_request_manage on oa_supply_request(org_id, status, execution_status, created_at desc);

create table oa_supply_request_item (
    id uuid primary key,
    request_id uuid not null,
    line_no integer not null,
    supply_id uuid not null,
    quantity numeric(18,4) not null,
    issued_quantity numeric(18,4) not null default 0,
    unique(request_id, line_no),
    unique(request_id, supply_id)
);
create index ix_oa_supply_request_item_supply on oa_supply_request_item(supply_id, request_id);

create table oa_supply_flow (
    id uuid primary key,
    org_id uuid not null,
    supply_id uuid not null,
    request_item_id uuid null,
    direction varchar(16) not null,
    quantity numeric(18,4) not null,
    balance_after numeric(18,4) not null,
    command_id uuid not null,
    operator_user_id uuid not null,
    occurred_at timestamptz not null
);
create unique index uk_oa_supply_flow_request_direction on oa_supply_flow(request_item_id, direction) where request_item_id is not null;
create unique index uk_oa_supply_flow_command on oa_supply_flow(org_id, command_id, direction, supply_id);
create index ix_oa_supply_flow_scope on oa_supply_flow(org_id, supply_id, occurred_at desc, id);
