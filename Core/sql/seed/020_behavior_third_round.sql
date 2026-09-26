-- 第三轮：活跃度与冷热分布。
-- 不继续机械增加内容类型，重点制造真实的活跃用户、潜水用户、热门内容与推荐行为差异。

-- 登录活跃度：约 20% 高频、40% 普通、40% 低频。
update sys_user u
   set last_login_at = case
       when c.sort_no % 5 = 0 then timestamptz '2026-09-26 18:00:00+08' - (c.sort_no % 18) * interval '1 hour'
       when c.sort_no % 5 in (1,2) then timestamptz '2026-09-25 20:00:00+08' - (c.sort_no % 16) * interval '1 day'
       else timestamptz '2026-09-10 20:00:00+08' - (c.sort_no % 28) * interval '1 day'
   end
  from seed_character_user c
 where u.id = c.user_id;

-- 每个社区前 2 个主题作为阶段性热门帖。点赞仍只来自本社区人物。
with hot_topics as (
    select s.topic_id, s.community_code, s.seq, t.created_at,
           row_number() over(partition by s.community_code order by s.seq) hot_no
      from seed_forum_large_topic s
      join forum_topic t on t.id = s.topic_id
), actors as (
    select c.community_code, c.user_id,
           row_number() over(partition by c.community_code order by c.sort_no, c.account) rn
      from seed_character_user c
)
insert into forum_topic_like(topic_id, user_id, created_at)
select h.topic_id, a.user_id,
       h.created_at + interval '2 days' + a.rn * interval '13 minutes'
  from hot_topics h
  join actors a on a.community_code = h.community_code
 where h.hot_no <= 2
on conflict do nothing;

with hot_topics as (
    select s.topic_id, s.community_code, s.seq, t.created_at,
           row_number() over(partition by s.community_code order by s.seq) hot_no
      from seed_forum_large_topic s
      join forum_topic t on t.id = s.topic_id
), actors as (
    select c.community_code, c.user_id,
           row_number() over(partition by c.community_code order by c.sort_no, c.account) rn
      from seed_character_user c
)
insert into forum_topic_favorite(topic_id, user_id, created_at)
select h.topic_id, a.user_id,
       h.created_at + interval '3 days' + a.rn * interval '17 minutes'
  from hot_topics h
  join actors a on a.community_code = h.community_code
 where h.hot_no = 1
   and a.rn % 3 = 1
on conflict do nothing;

-- 热门 Blog：每个社区取最早一篇大规模 Blog，活跃用户会点赞，部分收藏。
with hot_blog as (
    select s.post_id, s.community_code, p.published_at,
           row_number() over(partition by s.community_code order by s.seq) rn
      from seed_blog_large_post s
      join blog_post p on p.id = s.post_id
     where s.community_code <> 'ai'
), actors as (
    select c.community_code, c.user_id, c.sort_no
      from seed_character_user c
)
insert into blog_like(post_id, user_id, created_at)
select b.post_id, a.user_id,
       b.published_at + interval '1 day' + a.sort_no * interval '9 minutes'
  from hot_blog b
  join actors a on a.community_code = b.community_code
 where b.rn = 1
   and a.sort_no % 4 <> 3
on conflict do nothing;

with hot_blog as (
    select s.post_id, s.community_code, p.published_at,
           row_number() over(partition by s.community_code order by s.seq) rn
      from seed_blog_large_post s
      join blog_post p on p.id = s.post_id
     where s.community_code <> 'ai'
), actors as (
    select c.community_code, c.user_id, c.sort_no
      from seed_character_user c
)
insert into blog_favorite(post_id, user_id, created_at)
select b.post_id, a.user_id,
       b.published_at + interval '2 days' + a.sort_no * interval '11 minutes'
  from hot_blog b
  join actors a on a.community_code = b.community_code
 where b.rn = 1
   and a.sort_no % 5 = 0
on conflict do nothing;

-- 热门 Space：每个社区第一位人物最近一条动态会获得同社区更多互动。
with hot_space as (
    select s.post_id, s.community_code, p.created_at,
           row_number() over(partition by s.community_code order by p.created_at desc, s.seq desc) rn
      from seed_space_large_post s
      join space_post p on p.id = s.post_id
     where s.community_code <> 'ai'
), actors as (
    select c.community_code, c.user_id, c.sort_no
      from seed_character_user c
)
insert into space_like(post_id, user_id, created_at)
select p.post_id, a.user_id,
       p.created_at + interval '3 hours' + a.sort_no * interval '4 minutes'
  from hot_space p
  join actors a on a.community_code = p.community_code
 where p.rn = 1
   and a.sort_no % 3 <> 2
on conflict do nothing;

-- 第三轮推荐行为：活跃用户额外产生更多行为，潜水用户很少。
-- 基础的 20000 条仍保留，本轮约再增加 8000～10000 条。
with content_rank as (
    select c.*,
           row_number() over(partition by c.community_code order by c.published_at desc, c.content_id) content_no,
           count(*) over(partition by c.community_code) content_count
      from seed_recommend_content c
     where c.community_code <> 'ai'
), plans as (
    select u.user_id, u.account, u.community_code,
           gs.seq,
           case
               when u.sort_no % 5 = 0 then 120
               when u.sort_no % 5 in (1,2) then 45
               else 12
           end target_count
      from seed_character_user u
     cross join generate_series(1,120) gs(seq)
), selected as (
    select p.*, c.content_type, c.content_id, c.published_at
      from plans p
      join content_rank c on c.community_code = p.community_code
                         and c.content_no = ((abs(hashtext(p.account || '.round3')) + p.seq * 11 - 1) % c.content_count) + 1
     where p.seq <= p.target_count
)
insert into recommend_event(id, user_id, content_type, content_id, event_type, value, created_at)
select md5('aster.seed.recommend.round3.' || account || '.' || seq)::uuid,
       user_id,
       content_type,
       content_id,
       case seq % 12
           when 0 then 'favorite'
           when 1 then 'comment'
           when 2 then 'like'
           when 3 then 'click'
           else 'view'
       end,
       case when seq % 12 >= 4 then 15 + (seq * 23) % 360 else 1 end,
       greatest(published_at, timestamptz '2026-07-01 08:00:00+08')
           + (seq % 50) * interval '95 minutes'
  from selected
on conflict (id) do update
set event_type = excluded.event_type,
    value = excluded.value,
    created_at = excluded.created_at;

-- 第三轮加完互动后统一刷新展示统计。
update forum_topic t
   set like_count = x.like_count,
       favorite_count = x.favorite_count
  from (
      select s.topic_id,
             (select count(*) from forum_topic_like l where l.topic_id = s.topic_id)::int like_count,
             (select count(*) from forum_topic_favorite f where f.topic_id = s.topic_id)::int favorite_count
        from seed_forum_large_topic s
  ) x
 where t.id = x.topic_id;

update blog_post p
   set like_count = x.like_count,
       favorite_count = x.favorite_count,
       comment_count = x.comment_count
  from (
      select s.post_id,
             (select count(*) from blog_like l where l.post_id = s.post_id)::int like_count,
             (select count(*) from blog_favorite f where f.post_id = s.post_id)::int favorite_count,
             (select count(*) from blog_comment c where c.post_id = s.post_id)::int comment_count
        from seed_blog_large_post s
  ) x
 where p.id = x.post_id;

update space_post p
   set like_count = x.like_count,
       comment_count = x.comment_count
  from (
      select s.post_id,
             (select count(*) from space_like l where l.post_id = s.post_id)::int like_count,
             (select count(*) from space_comment c where c.post_id = s.post_id)::int comment_count
        from seed_space_large_post s
  ) x
 where p.id = x.post_id;

