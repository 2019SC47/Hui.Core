create table if not exists forum_board_subscribe (
    board_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (board_id, user_id)
);

create index if not exists ix_forum_board_subscribe_user
    on forum_board_subscribe (user_id, created_at desc);
