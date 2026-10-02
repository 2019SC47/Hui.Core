-- OA 公文：草稿版次、签发冻结、传阅签收与归档。
create table oa_official_document (
    id uuid primary key,
    org_id uuid not null,
    direction varchar(16) not null,
    title varchar(200) not null,
    document_no varchar(80) null,
    current_revision_id uuid null,
    issued_revision_id uuid null,
    status varchar(20) not null default 'DRAFT',
    archive_status varchar(20) not null default 'NONE',
    revision integer not null default 0,
    issue_command_id uuid null,
    archive_command_id uuid null,
    issued_by uuid null,
    issued_at timestamptz null,
    archived_by uuid null,
    archived_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create unique index uk_oa_official_document_no on oa_official_document(org_id, document_no) where document_no is not null;
create unique index uk_oa_official_issue_command on oa_official_document(org_id, issue_command_id) where issue_command_id is not null;
create unique index uk_oa_official_archive_command on oa_official_document(org_id, archive_command_id) where archive_command_id is not null;
create index ix_oa_official_document_scope on oa_official_document(org_id, status, archive_status, created_at desc);

create table oa_official_revision (
    id uuid primary key,
    document_id uuid not null,
    version_no integer not null,
    content text not null,
    checksum varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    unique(document_id, version_no)
);
create index ix_oa_official_revision_document on oa_official_revision(document_id, version_no desc);

create table oa_circulation (
    id uuid primary key,
    org_id uuid not null,
    document_id uuid not null,
    revision_id uuid not null,
    title varchar(200) not null,
    due_at timestamptz null,
    status varchar(20) not null default 'OPEN',
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index ix_oa_circulation_scope on oa_circulation(org_id, status, due_at, created_at desc);

create table oa_circulation_recipient (
    id uuid primary key,
    circulation_id uuid not null,
    user_id uuid not null,
    received_at timestamptz null,
    read_at timestamptz null,
    acknowledged_at timestamptz null,
    ack_command_id uuid null,
    comment varchar(500) null,
    unique(circulation_id, user_id)
);
create unique index uk_oa_circulation_ack_command on oa_circulation_recipient(circulation_id, ack_command_id) where ack_command_id is not null;
create index ix_oa_circulation_recipient_user on oa_circulation_recipient(user_id, acknowledged_at, circulation_id);
