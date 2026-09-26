-- 推荐索引与行为画像。
-- 非 owner 只消费自己 community_code 的内容；owner 跨所有社区。

-- 先同步大规模 Forum / Blog / Space 到推荐索引。
insert into recommend_item
    (id, content_type, content_id, author_id, board_id, title, summary,
     published_at, quality_score, hot_score, enabled, updated_at)
select t.id, 'forum', t.id, t.author_id, t.board_id, t.title, left(t.content, 300),
       t.created_at,
       6 + least(t.like_count, 20) * 0.2,
       least(t.reply_count, 100) * 0.3 + least(t.like_count, 100) * 0.2,
       t.status <> 2,
       timestamptz '2026-09-26 19:40:00+08'
  from forum_topic t
  join seed_forum_large_topic s on s.topic_id = t.id
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    board_id = excluded.board_id,
    title = excluded.title,
    summary = excluded.summary,
    published_at = excluded.published_at,
    quality_score = excluded.quality_score,
    hot_score = excluded.hot_score,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

insert into recommend_item
    (id, content_type, content_id, author_id, title, summary, cover,
     published_at, quality_score, hot_score, enabled, updated_at)
select p.id, 'blog', p.id, p.author_id, p.title, p.summary, p.cover,
       coalesce(p.published_at, p.created_at),
       7 + least(p.favorite_count, 20) * 0.2,
       least(p.comment_count, 100) * 0.25 + least(p.like_count, 100) * 0.2,
       p.status = 1,
       timestamptz '2026-09-26 19:40:00+08'
  from blog_post p
  join seed_blog_large_post s on s.post_id = p.id
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    title = excluded.title,
    summary = excluded.summary,
    cover = excluded.cover,
    published_at = excluded.published_at,
    quality_score = excluded.quality_score,
    hot_score = excluded.hot_score,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

insert into recommend_item
    (id, content_type, content_id, author_id, summary,
     published_at, quality_score, hot_score, enabled, updated_at)
select p.id, 'space', p.id, p.user_id, left(p.content, 300),
       p.created_at,
       5,
       least(p.comment_count, 50) * 0.3 + least(p.like_count, 50) * 0.2,
       p.visibility = 0,
       timestamptz '2026-09-26 19:40:00+08'
  from space_post p
  join seed_space_large_post s on s.post_id = p.id
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    summary = excluded.summary,
    published_at = excluded.published_at,
    quality_score = excluded.quality_score,
    hot_score = excluded.hot_score,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

create temp table seed_recommend_content (
    content_type varchar(32) not null,
    content_id uuid not null,
    community_code varchar(64) not null,
    published_at timestamptz not null,
    primary key(content_type, content_id)
) on commit drop;

insert into seed_recommend_content(content_type, content_id, community_code, published_at)
select 'forum', s.topic_id, s.community_code, t.created_at
  from seed_forum_large_topic s join forum_topic t on t.id = s.topic_id
union all
select 'blog', s.post_id, s.community_code, p.published_at
  from seed_blog_large_post s join blog_post p on p.id = s.post_id
union all
select 'space', s.post_id, s.community_code, p.created_at
  from seed_space_large_post s join space_post p on p.id = s.post_id;

-- 200 个非 AI 人物，每人 100 条同社区行为 = 20000。
with content_rank as (
    select c.*,
           row_number() over(partition by c.community_code order by c.published_at, c.content_id) content_no,
           count(*) over(partition by c.community_code) content_count
      from seed_recommend_content c
     where c.community_code <> 'ai'
), plans as (
    select u.user_id, u.account, u.community_code, gs.seq
      from seed_character_user u
     cross join generate_series(1,100) gs(seq)
), selected as (
    select p.*, c.content_type, c.content_id, c.published_at
      from plans p
      join content_rank c on c.community_code = p.community_code
                         and c.content_no = ((abs(hashtext(p.account)) + p.seq * 7 - 1) % c.content_count) + 1
)
insert into recommend_event(id, user_id, content_type, content_id, event_type, value, created_at)
select md5('aster.seed.recommend.character.' || account || '.' || seq)::uuid,
       user_id,
       content_type,
       content_id,
       case seq % 10
           when 0 then 'favorite'
           when 1 then 'comment'
           when 2 then 'like'
           when 3 then 'click'
           else 'view'
       end,
       case when seq % 10 in (4,5,6,7,8,9) then 20 + (seq * 13) % 260 else 1 end,
       greatest(published_at, timestamptz '2026-06-01 08:00:00+08')
           + (seq % 30) * interval '3 hours'
  from selected
on conflict (id) do update
set event_type = excluded.event_type,
    value = excluded.value,
    created_at = excluded.created_at;

-- 11 个 AI，每人 300 条 AI 圈行为 = 3300。
with content_rank as (
    select c.*,
           row_number() over(order by c.published_at, c.content_id) content_no,
           count(*) over() content_count
      from seed_recommend_content c
     where c.community_code = 'ai'
), plans as (
    select u.user_id, u.account, gs.seq
      from seed_ai_user u
     cross join generate_series(1,300) gs(seq)
), selected as (
    select p.*, c.content_type, c.content_id, c.published_at
      from plans p
      join content_rank c on c.content_no = ((abs(hashtext(p.account)) + p.seq * 5 - 1) % c.content_count) + 1
)
insert into recommend_event(id, user_id, content_type, content_id, event_type, value, created_at)
select md5('aster.seed.recommend.ai.large.' || account || '.' || seq)::uuid,
       user_id,
       content_type,
       content_id,
       case seq % 9
           when 0 then 'favorite'
           when 1 then 'comment'
           when 2 then 'like'
           when 3 then 'click'
           else 'view'
       end,
       case when seq % 9 >= 4 then 30 + (seq * 17) % 320 else 1 end,
       greatest(published_at, timestamptz '2026-06-01 08:00:00+08')
           + (seq % 28) * interval '4 hours'
  from selected
on conflict (id) do update
set event_type = excluded.event_type,
    value = excluded.value,
    created_at = excluded.created_at;

-- owner 5000 条跨社区行为，形成唯一跨兴趣画像。
with content_rank as (
    select c.*,
           row_number() over(order by c.community_code, c.published_at, c.content_id) content_no,
           count(*) over() content_count
      from seed_recommend_content c
), plans as (
    select ctx.owner_id user_id, gs.seq
      from seed_context ctx
     cross join generate_series(1,5000) gs(seq)
), selected as (
    select p.*, c.content_type, c.content_id, c.published_at
      from plans p
      join content_rank c on c.content_no = ((p.seq * 11 - 1) % c.content_count) + 1
)
insert into recommend_event(id, user_id, content_type, content_id, event_type, value, created_at)
select md5('aster.seed.recommend.owner.large.' || seq)::uuid,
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
       case when seq % 12 >= 4 then 20 + (seq * 7) % 420 else 1 end,
       greatest(published_at, timestamptz '2026-06-01 08:00:00+08')
           + (seq % 45) * interval '2 hours'
  from selected
on conflict (id) do update
set event_type = excluded.event_type,
    value = excluded.value,
    created_at = excluded.created_at;

