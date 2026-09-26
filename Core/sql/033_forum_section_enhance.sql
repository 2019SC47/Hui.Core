alter table forum_topic add column if not exists is_essence boolean not null default false;

create index if not exists ix_forum_topic_board_essence
    on forum_topic (board_id, is_essence, created_at desc);
