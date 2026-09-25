create table if not exists sys_notification (
    id uuid primary key,
    user_id uuid not null,
    actor_user_id uuid null,
    type varchar(32) not null,
    title varchar(200) not null,
    content varchar(500) null,
    biz_type varchar(64) null,
    biz_id uuid null,
    is_read boolean not null default false,
    read_at timestamptz null,
    created_at timestamptz not null
);

create index if not exists ix_sys_notification_user_time
    on sys_notification (user_id, created_at desc);
create index if not exists ix_sys_notification_user_unread
    on sys_notification (user_id, is_read, created_at desc);

create table if not exists sys_login_log (
    id uuid primary key,
    user_id uuid null,
    account varchar(64) not null,
    platform varchar(32) not null,
    success boolean not null,
    failure_reason varchar(500) null,
    ip varchar(128) null,
    user_agent varchar(1000) null,
    created_at timestamptz not null
);

create index if not exists ix_sys_login_log_user_time
    on sys_login_log (user_id, created_at desc);
create index if not exists ix_sys_login_log_account_time
    on sys_login_log (account, created_at desc);
