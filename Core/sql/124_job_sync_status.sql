alter table sys_job
    add column if not exists sync_status varchar(16) not null default 'PENDING',
    add column if not exists sync_error varchar(500) null,
    add column if not exists synced_at timestamptz null;

update sys_job set sync_status = 'SYNCED' where enabled = false and sync_status = 'PENDING';
