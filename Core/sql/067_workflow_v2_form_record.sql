alter table wf_application_version
    add column if not exists business_contract_snapshot jsonb null;

create table if not exists wf_form_record (
    id uuid primary key,
    application_id uuid not null,
    application_version_id uuid not null,
    owner_user_id uuid not null,
    organization_id uuid null,
    department_id uuid null,
    status varchar(32) not null default 'draft',
    data jsonb not null default '{}'::jsonb,
    revision integer not null default 0,
    workflow_instance_id uuid null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_wf_form_record_status check (status in ('draft', 'submitted', 'cancelled'))
);

create index if not exists ix_wf_form_record_owner
    on wf_form_record (owner_user_id, status, updated_at desc nulls last, created_at desc);

create index if not exists ix_wf_form_record_application
    on wf_form_record (application_id, application_version_id, status);

