-- OA 知识文档：文档元数据与只追加版本。
create table oa_knowledge_document (
    id uuid primary key,
    org_id uuid not null,
    project_id uuid null,
    title varchar(200) not null,
    current_version_id uuid null,
    visibility varchar(20) not null default 'TEAM',
    status varchar(20) not null default 'DRAFT',
    revision integer not null default 0,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_by uuid null,
    updated_at timestamptz null,
    check(revision >= 0)
);

create index ix_oa_knowledge_document_scope
    on oa_knowledge_document(org_id, project_id, status, created_at desc);

create table oa_knowledge_version (
    id uuid primary key,
    document_id uuid not null,
    version_no integer not null,
    content text not null,
    checksum varchar(64) not null,
    version_note varchar(500) null,
    created_by uuid not null,
    created_at timestamptz not null,
    unique(document_id, version_no),
    check(version_no > 0)
);

create index ix_oa_knowledge_version_document
    on oa_knowledge_version(document_id, version_no desc);
