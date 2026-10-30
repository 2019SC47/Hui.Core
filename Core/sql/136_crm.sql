create table if not exists crm_lead (
    id uuid primary key,
    org_id uuid not null,
    title varchar(200) not null check (length(trim(title)) > 0),
    company_name varchar(200) not null check (length(trim(company_name)) > 0),
    contact_name varchar(100),
    contact_phone varchar(50),
    owner_user_id uuid not null,
    description varchar(2000),
    revision integer not null default 1 check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz
);
create index if not exists ix_crm_lead_org_created on crm_lead(org_id, created_at desc, id);
create index if not exists ix_crm_lead_org_owner on crm_lead(org_id, owner_user_id, created_at desc, id);

create table if not exists crm_activity (
    id uuid primary key,
    org_id uuid not null,
    lead_id uuid not null,
    command_id uuid not null,
    content varchar(2000) not null check (length(trim(content)) > 0),
    occurred_at timestamptz not null,
    lead_revision integer not null check (lead_revision > 1),
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_crm_activity_command unique(org_id, lead_id, command_id)
);
create index if not exists ix_crm_activity_lead on crm_activity(org_id, lead_id, occurred_at desc, created_at desc, id);
