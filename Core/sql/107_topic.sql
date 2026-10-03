-- 跨内容 Topic 第一阶段：话题身份、内容绑定与用户关注。
create table if not exists topic (
    id uuid primary key,
    creator_user_id uuid not null,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(1000) null,
    cover_file_id uuid null,
    status varchar(20) not null,
    follower_count bigint not null default 0,
    content_count bigint not null default 0,
    revision integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index if not exists ux_topic_code on topic (code);
create index if not exists ix_topic_discovery on topic (status, created_at desc, id desc);
create index if not exists ix_topic_creator_created on topic (creator_user_id, created_at desc, id desc);

create table if not exists topic_binding (
    topic_id uuid not null,
    target_type varchar(40) not null,
    target_id uuid not null,
    created_by uuid not null,
    created_at timestamptz not null,
    primary key (topic_id, target_type, target_id)
);

create index if not exists ix_topic_binding_target
    on topic_binding (target_type, target_id, topic_id);
create index if not exists ix_topic_binding_topic_created
    on topic_binding (topic_id, created_at desc, target_id);

create table if not exists topic_follow (
    topic_id uuid not null,
    user_id uuid not null,
    followed_at timestamptz not null,
    primary key (topic_id, user_id)
);

create index if not exists ix_topic_follow_user
    on topic_follow (user_id, followed_at desc, topic_id);
