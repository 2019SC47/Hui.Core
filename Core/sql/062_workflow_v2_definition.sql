create table if not exists wf_application (
    id uuid primary key,
    application_code varchar(128) not null,
    application_name varchar(150) not null,
    business_system_code varchar(64) not null,
    category varchar(64) not null,
    application_type varchar(32) not null,
    biz_type varchar(128) null,
    description varchar(500) null,
    enabled boolean not null default true,
    current_version_id uuid null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    constraint uk_wf_application_code unique (application_code),
    constraint ck_wf_application_type check (application_type in ('dynamic', 'business'))
);

create index if not exists ix_wf_application_system on wf_application (business_system_code, enabled);
create index if not exists ix_wf_application_biz_type on wf_application (biz_type);

create table if not exists wf_application_draft (
    application_id uuid primary key,
    revision integer not null default 0,
    designer_data jsonb not null default '{}'::jsonb,
    data_schema jsonb not null default '{}'::jsonb,
    form_schema jsonb not null default '{}'::jsonb,
    ui_schema jsonb not null default '{}'::jsonb,
    rule_schema jsonb not null default '{}'::jsonb,
    flow_schema jsonb not null default '{}'::jsonb,
    settings jsonb not null default '{}'::jsonb,
    updated_by uuid not null,
    updated_at timestamptz not null
);

create table if not exists wf_application_version (
    id uuid primary key,
    application_id uuid not null,
    version_no integer not null,
    schema_version integer not null default 1,
    contract_version varchar(64) null,
    business_contract_snapshot jsonb null,
    designer_snapshot jsonb not null,
    data_schema jsonb not null,
    form_schema jsonb not null,
    ui_schema jsonb not null,
    rule_schema jsonb not null,
    flow_definition jsonb not null,
    runtime_definition jsonb not null,
    settings jsonb not null,
    checksum varchar(64) not null,
    version_note varchar(500) null,
    published_by uuid not null,
    published_at timestamptz not null,
    constraint uk_wf_application_version unique (application_id, version_no)
);

create index if not exists ix_wf_application_version_publish on wf_application_version (application_id, published_at desc);

create table if not exists wf_application_route (
    id uuid primary key,
    biz_type varchar(128) not null,
    organization_id uuid null,
    rule_schema jsonb not null default '{}'::jsonb,
    application_id uuid not null,
    priority integer not null default 0,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null
);

create index if not exists ix_wf_application_route_resolve
    on wf_application_route (biz_type, organization_id, enabled, priority desc);

