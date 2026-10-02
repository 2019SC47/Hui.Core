-- OA 用印：印章主数据、申请审批与实际用印事实。
create table oa_seal (
    id uuid primary key,
    org_id uuid not null,
    code varchar(40) not null,
    name varchar(100) not null,
    keeper_employee_id uuid not null,
    enabled boolean not null default true,
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);
create unique index uk_oa_seal_code on oa_seal(org_id, code);
create index ix_oa_seal_scope on oa_seal(org_id, enabled, code);

create table oa_seal_request (
    id uuid primary key,
    org_id uuid not null,
    request_no varchar(40) not null,
    applicant_user_id uuid not null,
    employee_id uuid not null,
    department_id uuid not null,
    seal_id uuid not null,
    document_title varchar(200) not null,
    copies integer not null,
    purpose varchar(1000) not null,
    status smallint not null default 0,
    execution_status varchar(20) not null default 'PENDING',
    workflow_instance_id uuid null,
    submitted_at timestamptz null,
    approved_at timestamptz null,
    canceled_at timestamptz null,
    used_at timestamptz null,
    used_by uuid null,
    actual_copies integer null,
    execute_command_id uuid null,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_seal_request_no on oa_seal_request(org_id, request_no);
create unique index uk_oa_seal_request_execute_command on oa_seal_request(org_id, execute_command_id) where execute_command_id is not null;
create index ix_oa_seal_request_applicant on oa_seal_request(applicant_user_id, status, created_at desc);
create index ix_oa_seal_request_admin on oa_seal_request(org_id, status, execution_status, created_at desc);
create index ix_oa_seal_request_workflow on oa_seal_request(workflow_instance_id) where workflow_instance_id is not null;
