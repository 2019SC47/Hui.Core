-- 系统通知广播：正文只保存一份，目标范围单独保存；用户读/删时才产生个人状态。

create table if not exists sys_notification_broadcast (
    id uuid primary key,
    actor_user_id uuid null,
    type varchar(32) not null,
    title varchar(200) not null,
    content varchar(500) null,
    biz_type varchar(64) null,
    biz_id uuid null,
    created_at timestamptz not null
);

create index if not exists ix_sys_notification_broadcast_time
    on sys_notification_broadcast (created_at desc, id);
create index if not exists ix_sys_notification_broadcast_type_time
    on sys_notification_broadcast (type, created_at desc, id);

create table if not exists sys_notification_broadcast_target (
    id uuid primary key,
    broadcast_id uuid not null,
    target_type varchar(20) not null,
    target_id uuid null
);

create index if not exists ix_sys_notification_broadcast_target_lookup
    on sys_notification_broadcast_target (target_type, target_id, broadcast_id);
create unique index if not exists uk_sys_notification_broadcast_target_value
    on sys_notification_broadcast_target (broadcast_id, target_type, target_id)
    where target_id is not null;
create unique index if not exists uk_sys_notification_broadcast_target_all
    on sys_notification_broadcast_target (broadcast_id, target_type)
    where target_id is null;

create table if not exists sys_notification_broadcast_state (
    broadcast_id uuid not null,
    user_id uuid not null,
    read_at timestamptz null,
    deleted_at timestamptz null,
    primary key (broadcast_id, user_id)
);

create index if not exists ix_sys_notification_broadcast_state_user
    on sys_notification_broadcast_state (user_id, read_at, deleted_at, broadcast_id);
