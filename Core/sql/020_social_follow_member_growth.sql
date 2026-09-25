-- 用户关注 / 粉丝，以及会员成长等级。

create table if not exists social_follow (
    id uuid primary key,
    follower_user_id uuid not null,
    following_user_id uuid not null,
    created_at timestamptz not null,
    constraint uk_social_follow_user unique (follower_user_id, following_user_id),
    constraint ck_social_follow_not_self check (follower_user_id <> following_user_id)
);

create index if not exists ix_social_follow_following on social_follow (following_user_id, created_at desc);
create index if not exists ix_social_follow_follower on social_follow (follower_user_id, created_at desc);

alter table member_profile add column if not exists experience integer not null default 0;
alter table member_profile add column if not exists growth_level integer not null default 1;
alter table member_checkin add column if not exists experience_gained integer not null default 0;

create table if not exists forum_board_manager (
    board_id uuid not null,
    user_id uuid not null,
    created_at timestamptz not null,
    primary key (board_id, user_id)
);

create index if not exists ix_forum_board_manager_user on forum_board_manager (user_id, board_id);
