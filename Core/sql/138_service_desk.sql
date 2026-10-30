create table if not exists sd_request (
    id uuid primary key,
    org_id uuid not null,
    create_command_id uuid not null,
    title varchar(200) not null check (length(trim(title)) > 0),
    description varchar(2000),
    status varchar(20) not null check (status in ('OPEN', 'ASSIGNED', 'PROCESSING')),
    requester_user_id uuid not null,
    assignee_user_id uuid,
    revision integer not null default 1 check (revision > 0),
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_sd_request_create_command unique (org_id, requester_user_id, create_command_id)
);
create index if not exists ix_sd_request_org_created on sd_request(org_id, created_at desc, id);
create index if not exists ix_sd_request_org_assignee on sd_request(org_id, assignee_user_id, created_at desc, id);

create table if not exists sd_note (
    id uuid primary key,
    org_id uuid not null,
    request_id uuid not null,
    command_id uuid not null,
    kind varchar(20) not null check (kind in ('assign', 'handle')),
    content varchar(2000) not null check (length(trim(content)) > 0),
    assignee_user_id uuid,
    request_revision integer not null check (request_revision > 1),
    created_by uuid not null,
    created_at timestamptz not null,
    constraint uk_sd_note_command unique (org_id, request_id, command_id)
);
create index if not exists ix_sd_note_request on sd_note(org_id, request_id, created_at desc, id);
