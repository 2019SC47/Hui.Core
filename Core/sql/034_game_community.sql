create table if not exists game_community (
    game_id uuid primary key,
    forum_board_id uuid null,
    chat_session_id uuid null,
    updated_at timestamptz not null
);

create index if not exists ix_game_community_forum_board
    on game_community (forum_board_id)
    where forum_board_id is not null;

create index if not exists ix_game_community_chat_session
    on game_community (chat_session_id)
    where chat_session_id is not null;
