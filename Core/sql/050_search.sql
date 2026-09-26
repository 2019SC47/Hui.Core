create table if not exists search_history (
    user_id uuid not null,
    keyword varchar(100) not null,
    searched_at timestamptz not null,
    primary key (user_id, keyword)
);

create index if not exists ix_search_history_user_time on search_history (user_id, searched_at desc);
