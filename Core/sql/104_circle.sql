-- Circle 长期社区空间第一阶段：社区、成员关系与加入申请。
create table if not exists circle (
    id uuid primary key,
    owner_user_id uuid not null,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(1000) null,
    avatar_file_id uuid null,
    cover_file_id uuid null,
    visibility varchar(20) not null,
    join_policy varchar(20) not null,
    status varchar(20) not null,
    member_count integer not null default 0,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index if not exists ux_circle_code on circle (code);
create index if not exists ix_circle_discovery on circle (visibility, status, created_at desc, id);
create index if not exists ix_circle_owner_created on circle (owner_user_id, created_at desc);

create table if not exists circle_member (
    circle_id uuid not null,
    user_id uuid not null,
    role_code varchar(20) not null,
    status varchar(20) not null,
    joined_at timestamptz not null,
    updated_at timestamptz null,
    primary key (circle_id, user_id)
);

create index if not exists ix_circle_member_user_status
    on circle_member (user_id, status, joined_at desc, circle_id);
create index if not exists ix_circle_member_circle_status
    on circle_member (circle_id, status, joined_at desc, user_id);

create table if not exists circle_join_request (
    id uuid primary key,
    circle_id uuid not null,
    user_id uuid not null,
    message varchar(500) null,
    status varchar(20) not null,
    handled_by uuid null,
    handled_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index if not exists ux_circle_join_request_pending
    on circle_join_request (circle_id, user_id)
    where status = 'pending';
create index if not exists ix_circle_join_request_circle_status
    on circle_join_request (circle_id, status, created_at, id);
create index if not exists ix_circle_join_request_user_created
    on circle_join_request (user_id, created_at desc, id);
