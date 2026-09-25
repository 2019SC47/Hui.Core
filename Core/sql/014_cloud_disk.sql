-- 个人网盘：与 file_storage / file_relation 完全独立。

create table disk_entry (
    id uuid primary key,
    user_id uuid not null,
    parent_id uuid,
    entry_type varchar(16) not null,
    name varchar(500) not null,
    content_type varchar(256),
    file_size bigint,
    file_hash varchar(128),
    ftp_server_code varchar(64),
    ftp_path varchar(1000),
    stored_name varchar(500),
    created_at timestamptz not null,
    updated_at timestamptz
);

create index ix_disk_entry_parent on disk_entry (user_id, parent_id, entry_type, name);
create index ix_disk_entry_hash on disk_entry (user_id, file_hash);
