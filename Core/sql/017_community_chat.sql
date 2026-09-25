-- 社区聊天室：会话业务绑定、公开目录。

alter table chat_session add column if not exists description varchar(500);
alter table chat_session add column if not exists is_public boolean not null default false;
alter table chat_session add column if not exists biz_type varchar(64);
alter table chat_session add column if not exists biz_id uuid;

create index if not exists ix_chat_session_biz
    on chat_session (biz_type, biz_id)
    where biz_type is not null and biz_id is not null;

create index if not exists ix_chat_session_public_room
    on chat_session (is_public, created_at desc)
    where type = 'room';
