alter table disk_entry
    add column if not exists deleted_at timestamptz,
    add column if not exists recycle_root_id uuid;

create index if not exists ix_disk_entry_recycle
    on disk_entry (user_id, recycle_root_id, deleted_at);

create table if not exists disk_share (
    id uuid primary key,
    entry_id uuid not null,
    owner_id uuid not null,
    token varchar(64) not null,
    expires_at timestamptz,
    created_at timestamptz not null
);

create unique index if not exists ux_disk_share_token on disk_share (token);
create index if not exists ix_disk_share_owner on disk_share (owner_id, created_at desc);
create index if not exists ix_disk_share_entry on disk_share (entry_id);
