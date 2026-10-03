-- CloudDisk 管理治理：下载/访问计数与用户级配额覆盖。
alter table disk_entry
    add column if not exists download_count bigint not null default 0;

alter table disk_share
    add column if not exists access_count bigint not null default 0;

create table if not exists disk_user_quota (
    user_id uuid primary key,
    total_quota_bytes bigint not null,
    remark varchar(500) null,
    updated_by uuid null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index if not exists ix_disk_entry_admin_audit
    on disk_entry (entry_type, user_id, deleted_at, file_size, created_at desc);

create index if not exists ix_disk_share_admin_audit
    on disk_share (owner_id, expires_at, created_at desc);
