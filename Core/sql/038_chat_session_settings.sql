alter table chat_session_member
    add column if not exists is_top boolean not null default false,
    add column if not exists is_muted boolean not null default false,
    add column if not exists is_hidden boolean not null default false;

create index if not exists ix_chat_member_session_list
    on chat_session_member (user_id, is_hidden, is_top);
