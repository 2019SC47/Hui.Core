-- Chat：私聊 / 群聊 / 聊天室统一会话模型。

create table chat_session (
    id uuid primary key,
    type varchar(16) not null,
    private_key varchar(80) null,
    name varchar(100) null,
    avatar varchar(500) null,
    description varchar(500) null,
    is_public boolean not null default false,
    biz_type varchar(64) null,
    biz_id uuid null,
    owner_id uuid null,
    member_count integer not null default 0,
    message_count integer not null default 0,
    last_message_id uuid null,
    last_message_at timestamptz null,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create unique index uk_chat_session_private on chat_session (private_key) where private_key is not null;
create index ix_chat_session_type on chat_session (type);
create index ix_chat_session_biz on chat_session (biz_type, biz_id) where biz_type is not null and biz_id is not null;
create index ix_chat_session_public_room on chat_session (is_public, created_at desc) where type = 'room';

create table chat_session_member (
    session_id uuid not null,
    user_id uuid not null,
    role varchar(16) not null default 'member',
    nickname varchar(100) null,
    last_read_message_id uuid null,
    unread_count integer not null default 0,
    joined_at timestamptz not null,
    primary key (session_id, user_id)
);

create index ix_chat_member_user on chat_session_member (user_id, joined_at desc);

create table chat_message (
    id uuid primary key,
    session_id uuid not null,
    sender_id uuid not null,
    message_type varchar(16) not null,
    content text null,
    file_url varchar(1000) null,
    reply_message_id uuid null,
    created_at timestamptz not null
);

create index ix_chat_message_session on chat_message (session_id, created_at desc);
create index ix_chat_message_sender on chat_message (sender_id, created_at desc);
