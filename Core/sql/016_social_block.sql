-- 用户社交拉黑。只控制社交与私聊，不删除好友和历史聊天记录。

create table social_block (
    user_id uuid not null,
    blocked_user_id uuid not null,
    created_at timestamptz not null,
    constraint pk_social_block primary key (user_id, blocked_user_id)
);

create index ix_social_block_blocked on social_block (blocked_user_id, user_id);
