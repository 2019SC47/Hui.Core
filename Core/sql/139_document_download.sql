create table if not exists document_download_task (
    id uuid primary key,
    owner_user_id uuid not null,
    org_id uuid,
    business_system varchar(40) not null,
    business_type varchar(60),
    business_id uuid not null,
    mode varchar(20) not null check (mode in ('single')),
    name varchar(300) not null check (length(trim(name)) > 0),
    status varchar(20) not null check (status in ('ready', 'failed', 'cancelled')),
    item_count integer not null check (item_count > 0),
    total_size bigint not null check (total_size >= 0),
    prepared_size bigint not null check (prepared_size >= 0),
    error_code varchar(80),
    error_message varchar(1000),
    retryable boolean not null default false,
    expires_at timestamptz,
    ready_at timestamptz,
    created_at timestamptz not null,
    updated_at timestamptz
);

create index if not exists ix_document_download_task_owner
    on document_download_task (owner_user_id, created_at desc, id);

create unique index if not exists uk_document_download_task_ready_source
    on document_download_task (owner_user_id, business_system, business_id)
    where status = 'ready';

create table if not exists document_download_item (
    id uuid primary key,
    task_id uuid not null,
    line_no integer not null check (line_no > 0),
    source_type varchar(40) not null,
    source_id uuid not null,
    source_version varchar(80),
    storage_file_id uuid,
    display_name varchar(300) not null,
    relative_path varchar(500),
    size bigint not null check (size >= 0),
    content_hash varchar(128),
    status varchar(20) not null check (status in ('ready', 'failed', 'cancelled')),
    error_code varchar(80),
    error_message varchar(1000),
    retryable boolean not null default false,
    constraint uk_document_download_item_line unique (task_id, line_no)
);

create index if not exists ix_document_download_item_task on document_download_item (task_id, line_no);

create table if not exists document_download_artifact (
    id uuid primary key,
    task_id uuid not null,
    item_id uuid not null,
    artifact_type varchar(20) not null check (artifact_type in ('source')),
    storage_file_id uuid,
    file_name varchar(300) not null,
    content_type varchar(200) not null,
    size bigint not null check (size >= 0),
    etag varchar(128) not null,
    expires_at timestamptz,
    created_at timestamptz not null
);

create index if not exists ix_document_download_artifact_task on document_download_artifact (task_id, created_at);

create table if not exists document_download_ticket (
    id uuid primary key,
    task_id uuid not null,
    artifact_id uuid not null,
    user_id uuid not null,
    subject_type varchar(20) not null,
    subject_id uuid not null,
    token_hash varchar(64) not null,
    expires_at timestamptz not null,
    revoked_at timestamptz,
    created_at timestamptz not null,
    constraint uk_document_download_ticket_hash unique (token_hash)
);

create index if not exists ix_document_download_ticket_task on document_download_ticket (task_id, created_at desc);

create table if not exists document_download_event (
    id uuid primary key,
    task_id uuid not null,
    ticket_id uuid,
    event_type varchar(40) not null check (event_type in ('created', 'ready', 'download_started', 'failed', 'cancelled')),
    message varchar(1000),
    created_at timestamptz not null
);

create index if not exists ix_document_download_event_task
    on document_download_event (task_id, created_at desc, id);
