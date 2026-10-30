create table if not exists qms_inspection_item (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null check (length(btrim(code)) > 0),
    name varchar(200) not null check (length(btrim(name)) > 0),
    measurement_type varchar(20) not null check (measurement_type in ('qualitative', 'quantitative')),
    unit varchar(30),
    enabled boolean not null default true,
    revision integer not null default 0 check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_qms_inspection_item_org_code unique (org_id, code),
    constraint ck_qms_inspection_item_unit check (measurement_type <> 'quantitative' or coalesce(length(btrim(unit)), 0) > 0)
);

create table if not exists qms_inspection_plan (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null check (length(btrim(code)) > 0),
    name varchar(200) not null check (length(btrim(name)) > 0),
    enabled boolean not null default true,
    revision integer not null default 0 check (revision >= 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_qms_inspection_plan_org_code unique (org_id, code)
);

create table if not exists qms_inspection_plan_line (
    id uuid primary key,
    org_id uuid not null,
    plan_id uuid not null,
    line_no integer not null check (line_no > 0),
    inspection_item_id uuid not null,
    acceptance_criteria varchar(1000) not null check (length(btrim(acceptance_criteria)) > 0),
    is_required boolean not null default true,
    constraint uk_qms_inspection_plan_line_no unique (org_id, plan_id, line_no),
    constraint uk_qms_inspection_plan_line_item unique (org_id, plan_id, inspection_item_id)
);

create index if not exists ix_qms_inspection_item_org_enabled_code
    on qms_inspection_item (org_id, enabled, code, id);
create index if not exists ix_qms_inspection_plan_org_enabled_code
    on qms_inspection_plan (org_id, enabled, code, id);
create index if not exists ix_qms_inspection_plan_line_item
    on qms_inspection_plan_line (org_id, inspection_item_id);
