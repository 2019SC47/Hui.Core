-- 互联网内容统一 @ 提及事实。内容本体仍归各业务模块，本表只保存稳定用户关系与展示位置。
create table if not exists sys_content_mention (
    id uuid primary key,
    source_type varchar(40) not null,
    source_id uuid not null,
    root_biz_type varchar(40) not null,
    root_biz_id uuid not null,
    actor_user_id uuid not null,
    mentioned_user_id uuid not null,
    start_index integer not null,
    text_length integer not null,
    display_text varchar(100) not null,
    created_at timestamptz not null
);

create unique index if not exists ux_sys_content_mention_source_position
    on sys_content_mention (source_type, source_id, start_index);

create index if not exists ix_sys_content_mention_source
    on sys_content_mention (source_type, source_id, start_index);

create index if not exists ix_sys_content_mention_user_time
    on sys_content_mention (mentioned_user_id, created_at desc, id);
