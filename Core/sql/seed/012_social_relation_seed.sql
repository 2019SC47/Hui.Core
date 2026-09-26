-- 大规模社交关系 Seed。
-- 非 owner 关系严格限制在同 community_code；owner 允许跨社区。

-- 每个人最多关注本社区 20 人。
with candidates as (
    select a.user_id follower_user_id,
           b.user_id following_user_id,
           a.community_code,
           row_number() over(
               partition by a.user_id
               order by ((b.sort_no - a.sort_no + 1000) % 1000), b.sort_no, b.account
           ) rn
      from seed_character_user a
      join seed_character_user b on b.community_code = a.community_code
                                and b.user_id <> a.user_id
)
insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.social.follow.large.' || follower_user_id::text || '.' || following_user_id::text)::uuid,
       follower_user_id,
       following_user_id,
       timestamptz '2026-05-01 10:00:00+08' + rn * interval '17 minutes'
  from candidates
 where rn <= 20
on conflict (follower_user_id, following_user_id) do nothing;

-- AI 圈内部额外补足关注，但仍只在 AI 圈。
with ranked as (
    select a.user_id,
           row_number() over(order by a.account) rn,
           count(*) over() cnt
      from seed_ai_user a
), pairs as (
    select a.user_id follower_user_id,
           b.user_id following_user_id,
           row_number() over(order by a.rn, b.rn) seq
      from ranked a
      join ranked b on b.user_id <> a.user_id
)
insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.social.follow.ai.large.' || follower_user_id::text || '.' || following_user_id::text)::uuid,
       follower_user_id,
       following_user_id,
       timestamptz '2026-05-03 12:00:00+08' + seq * interval '9 minutes'
  from pairs
on conflict (follower_user_id, following_user_id) do nothing;

-- owner 与 200 个非 AI 人物双向关注；这是唯一跨社区关注关系。
insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.social.follow.owner.' || c.user_id::text)::uuid,
       ctx.owner_id,
       c.user_id,
       timestamptz '2026-05-06 09:00:00+08' + row_number() over(order by c.community_code, c.sort_no) * interval '4 minutes'
  from seed_character_user c
 cross join seed_context ctx
on conflict (follower_user_id, following_user_id) do nothing;

insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.social.follow.owner.reverse.' || c.user_id::text)::uuid,
       c.user_id,
       ctx.owner_id,
       timestamptz '2026-05-07 09:00:00+08' + row_number() over(order by c.community_code, c.sort_no) * interval '4 minutes'
  from seed_character_user c
 cross join seed_context ctx
on conflict (follower_user_id, following_user_id) do nothing;

-- 好友：每个用户从同社区候选中取前 3 组无向关系，再写双向记录。
with undirected as (
    select a.user_id user_a,
           b.user_id user_b,
           a.community_code,
           row_number() over(
               partition by a.user_id
               order by b.sort_no, b.account
           ) rn
      from seed_character_user a
      join seed_character_user b on b.community_code = a.community_code
                                and b.sort_no > a.sort_no
), picked as (
    select user_a, user_b, community_code
      from undirected
     where rn <= 3
), directed as (
    select user_a user_id, user_b friend_id, community_code from picked
    union
    select user_b, user_a, community_code from picked
)
insert into social_friend(user_id, friend_id, created_at)
select user_id,
       friend_id,
       timestamptz '2026-05-10 18:00:00+08' + row_number() over(order by community_code, user_id, friend_id) * interval '5 minutes'
  from directed
on conflict (user_id, friend_id) do nothing;

-- owner 只与每个社区的前两位人物建立好友关系。
with selected as (
    select c.*,
           row_number() over(partition by c.community_code order by c.sort_no, c.account) rn
      from seed_character_user c
), pairs as (
    select ctx.owner_id user_id, s.user_id friend_id, s.community_code
      from selected s cross join seed_context ctx
     where s.rn <= 2
    union all
    select s.user_id, ctx.owner_id, s.community_code
      from selected s cross join seed_context ctx
     where s.rn <= 2
)
insert into social_friend(user_id, friend_id, created_at)
select user_id,
       friend_id,
       timestamptz '2026-05-15 20:00:00+08' + row_number() over(order by community_code, user_id) * interval '8 minutes'
  from pairs
on conflict (user_id, friend_id) do nothing;

