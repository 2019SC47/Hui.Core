create table if not exists hrm_assignment (
    id uuid primary key,
    org_id uuid not null,
    employee_id uuid not null,
    user_id uuid not null,
    dept_id uuid not null,
    dept_name varchar(200) not null,
    job_title varchar(100),
    effective_from timestamptz not null,
    effective_to timestamptz,
    change_reason varchar(500),
    status varchar(20) not null check (status in ('draft', 'active', 'history')),
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint ck_hrm_assignment_period check (effective_to is null or effective_to >= effective_from)
);
create unique index if not exists uk_hrm_assignment_active on hrm_assignment (org_id, employee_id) where status = 'active';
create index if not exists ix_hrm_assignment_employee on hrm_assignment (org_id, employee_id, effective_from desc);

create table if not exists hrm_contract (
    id uuid primary key,
    org_id uuid not null,
    employee_id uuid not null,
    user_id uuid not null,
    contract_no varchar(50) not null check (length(trim(contract_no)) > 0),
    contract_type varchar(30) not null check (contract_type in ('fixed_term', 'open_ended', 'internship', 'service')),
    start_date timestamptz not null,
    end_date timestamptz,
    signed_date timestamptz,
    status varchar(20) not null check (status in ('draft', 'active', 'terminated')),
    revision integer not null check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_hrm_contract_no unique (org_id, contract_no),
    constraint ck_hrm_contract_period check (end_date is null or end_date >= start_date)
);
create index if not exists ix_hrm_contract_employee on hrm_contract (org_id, employee_id, start_date desc);
create unique index if not exists uk_hrm_contract_active on hrm_contract (org_id, employee_id) where status = 'active';

create table if not exists hrm_contract_attachment (
    id uuid primary key,
    org_id uuid not null,
    contract_id uuid not null,
    file_id uuid not null,
    file_name varchar(500) not null,
    file_size bigint not null check (file_size >= 0),
    sort_order integer not null check (sort_order >= 0),
    constraint uk_hrm_contract_attachment_file unique (contract_id, file_id),
    constraint uk_hrm_contract_attachment_sort unique (contract_id, sort_order)
);
create index if not exists ix_hrm_contract_attachment on hrm_contract_attachment (contract_id, sort_order);

create table if not exists hrm_command (
    id uuid primary key,
    org_id uuid not null,
    command_id uuid not null,
    target_type varchar(20) not null check (target_type in ('assignment', 'contract')),
    target_id uuid not null,
    action varchar(20) not null check (action in ('create', 'update', 'activate', 'terminate')),
    content_hash varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_hrm_command unique (org_id, command_id)
);
