create table forum_board (
    id uuid primary key,
    parent_id uuid null,
    code varchar(64) not null,
    name varchar(100) not null,
    description varchar(500) null,
    icon varchar(200) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_forum_board_code unique (code)
);

create index ix_forum_board_parent on forum_board (parent_id, sort);

create table forum_topic (
    id uuid primary key,
    board_id uuid not null,
    author_id uuid not null,
    title varchar(200) not null,
    content text not null,
    status smallint not null default 1,
    is_top boolean not null default false,
    view_count integer not null default 0,
    reply_count integer not null default 0,
    like_count integer not null default 0,
    favorite_count integer not null default 0,
    last_reply_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index ix_forum_topic_board on forum_topic (board_id, is_top desc, last_reply_at desc, created_at desc);
create index ix_forum_topic_author on forum_topic (author_id, created_at desc);
create index ix_forum_topic_status on forum_topic (status, created_at desc);

create table forum_reply (
    id uuid primary key,
    topic_id uuid not null,
    user_id uuid not null,
    parent_id uuid null,
    reply_user_id uuid null,
    content text not null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create index ix_forum_reply_topic on forum_reply (topic_id, created_at);
create index ix_forum_reply_parent on forum_reply (parent_id);

create table forum_topic_like (
    topic_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (topic_id, user_id)
);

create index ix_forum_topic_like_user on forum_topic_like (user_id, created_at desc);

create table forum_topic_favorite (
    topic_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (topic_id, user_id)
);

create index ix_forum_topic_favorite_user on forum_topic_favorite (user_id, created_at desc);
