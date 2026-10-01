-- 通用文件：物理 FTP 记录与业务关联记录严格分离。

create table file_storage (
    id uuid primary key,
    original_name varchar(500) not null,
    stored_name varchar(500) not null,
    extension varchar(64),
    content_type varchar(256),
    file_size bigint not null,
    file_hash varchar(128),
    ftp_server_code varchar(64) not null,
    ftp_path varchar(1000) not null,
    is_public boolean not null default false,
    created_by uuid,
    created_at timestamptz not null
);

create index ix_file_storage_hash on file_storage (file_hash);
create index ix_file_storage_ftp on file_storage (ftp_server_code, ftp_path);

create table file_relation (
    id uuid primary key,
    file_id uuid not null,
    biz_type varchar(64) not null,
    biz_id uuid not null,
    biz_sub_id uuid,
    display_name varchar(500),
    sort integer not null default 0,
    created_by uuid,
    created_at timestamptz not null
);

create index ix_file_relation_biz on file_relation (biz_type, biz_id, biz_sub_id, sort);
create index ix_file_relation_file on file_relation (file_id);
