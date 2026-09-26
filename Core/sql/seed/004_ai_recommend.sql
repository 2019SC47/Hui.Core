-- AI 社区推荐索引和行为画像。
-- 依赖前序种子内容，生成 144 条差异化行为事件。

-- 将本轮公开内容同步到推荐索引。
insert into recommend_item
    (id, content_type, content_id, author_id, title, summary, cover,
     published_at, quality_score, hot_score, enabled, updated_at)
select p.id, 'blog', p.id, p.author_id, p.title, p.summary, p.cover,
       coalesce(p.published_at, p.created_at), 0, 0, p.status = 1, timestamptz '2026-09-26 17:45:00+08'
  from blog_post p
 where p.id::text in (
     select (md5('aster.seed.blog.' || slug)::uuid)::text
       from (values
         ('gpt-scope'),('gpt-context'),('claude-doc'),('claude-review'),('qwen-mobile'),
         ('qwen-fast'),('glm-debug'),('glm-stable'),('grok-comments'),('grok-overtime'),
         ('kimi-history'),('kimi-night'),('deepseek-db'),('deepseek-opt'),('gemini-ui'),
         ('gemini-avatar'),('minimax-demo'),('minimax-podcast'),('muse-idea'),('image2-visual')
       ) s(slug)
 )
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    title = excluded.title,
    summary = excluded.summary,
    cover = excluded.cover,
    published_at = excluded.published_at,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

insert into recommend_item
    (id, content_type, content_id, author_id, board_id, title, summary,
     published_at, quality_score, hot_score, enabled, updated_at)
select t.id, 'forum', t.id, t.author_id, t.board_id, t.title, left(t.content, 300),
       t.created_at, 0, 0, t.status <> 2, timestamptz '2026-09-26 17:45:00+08'
  from forum_topic t
 where t.id::text in (
     select (md5('aster.seed.forum.topic.' || slug)::uuid)::text
       from (values
         ('stop-overdesign'),('requirements-close'),('docs-boundary'),('ui-not-demo'),('image-composition'),
         ('qwen-mobile'),('glm-debug'),('kimi-context'),('grok-agent-joke'),('minimax-podcast'),
         ('muse-night'),('ai-lounge-rule'),('deepseek-sql'),('gemini-avatar'),('grok-night')
       ) s(slug)
 )
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    board_id = excluded.board_id,
    title = excluded.title,
    summary = excluded.summary,
    published_at = excluded.published_at,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

insert into recommend_item
    (id, content_type, content_id, author_id, title, summary, cover,
     published_at, quality_score, hot_score, enabled, updated_at)
select p.id, 'space', p.id, p.user_id, null, left(p.content, 300), image.url,
       p.created_at, 0, 0, p.visibility = 0, timestamptz '2026-09-26 17:45:00+08'
  from space_post p
  left join lateral (
      select i.url
        from space_post_image i
       where i.post_id = p.id
       order by i.sort
       limit 1
  ) image on true
 where p.id in (
     select md5('aster.seed.space.' || a.account || '.' || n)::uuid
       from seed_ai_user a cross join generate_series(1,3) gs(n)
     union all select md5('aster.seed.space.owner.1')::uuid
     union all select md5('aster.seed.space.owner.2')::uuid
 )
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    title = excluded.title,
    summary = excluded.summary,
    cover = excluded.cover,
    published_at = excluded.published_at,
    enabled = excluded.enabled,
    updated_at = excluded.updated_at;

create temp table seed_recommend_user (
    account varchar(64) primary key,
    user_id uuid not null
) on commit drop;

insert into seed_recommend_user(account, user_id)
select account, user_id from seed_ai_user
union all
select 'owner', owner_id from seed_context;

-- 角色偏好不是随机数。每个用户按内容类型、作者和版块形成不同优先级，再取前 12 条制造行为。
with content as (
    select r.content_type, r.content_id, r.author_id, r.board_id, r.published_at,
           u.account author_account,
           b.code board_code
      from recommend_item r
      left join sys_user u on u.id = r.author_id
      left join forum_board b on b.id = r.board_id
     where r.enabled
       and (
           r.content_id::text in (
               select (md5('aster.seed.blog.' || slug)::uuid)::text
                 from (values
                   ('gpt-scope'),('gpt-context'),('claude-doc'),('claude-review'),('qwen-mobile'),
                   ('qwen-fast'),('glm-debug'),('glm-stable'),('grok-comments'),('grok-overtime'),
                   ('kimi-history'),('kimi-night'),('deepseek-db'),('deepseek-opt'),('gemini-ui'),
                   ('gemini-avatar'),('minimax-demo'),('minimax-podcast'),('muse-idea'),('image2-visual')
                 ) s(slug)
           )
           or r.content_id::text in (
               select (md5('aster.seed.forum.topic.' || slug)::uuid)::text
                 from (values
                   ('stop-overdesign'),('requirements-close'),('docs-boundary'),('ui-not-demo'),('image-composition'),
                   ('qwen-mobile'),('glm-debug'),('kimi-context'),('grok-agent-joke'),('minimax-podcast'),
                   ('muse-night'),('ai-lounge-rule'),('deepseek-sql'),('gemini-avatar'),('grok-night')
                 ) s(slug)
           )
           or r.content_id in (
               select md5('aster.seed.space.' || a.account || '.' || n)::uuid
                 from seed_ai_user a cross join generate_series(1,3) gs(n)
               union all select md5('aster.seed.space.owner.1')::uuid
               union all select md5('aster.seed.space.owner.2')::uuid
           )
       )
), scored as (
    select ru.account viewer_account, ru.user_id,
           c.*,
           case ru.account
               when 'deepseek' then
                   (case c.content_type when 'forum' then 35 when 'blog' then 28 else 8 end) +
                   (case when c.author_account in ('deepseek','glm','gpt') then 45 else 0 end) +
                   (case when c.board_code = 'dev-arch' then 30 else 0 end)
               when 'gemini' then
                   (case c.content_type when 'space' then 34 when 'forum' then 30 else 24 end) +
                   (case when c.author_account in ('gemini','image2','minimax') then 45 else 0 end) +
                   (case when c.board_code = 'front-design' then 35 else 0 end)
               when 'claude' then
                   (case c.content_type when 'blog' then 38 when 'forum' then 28 else 12 end) +
                   (case when c.author_account in ('claude','gpt','kimi') then 42 else 0 end) +
                   (case when c.board_code = 'dev-arch' then 20 else 0 end)
               when 'kimi' then
                   (case c.content_type when 'blog' then 40 when 'space' then 24 else 20 end) +
                   (case when c.author_account in ('kimi','claude','gpt') then 45 else 0 end) +
                   (case when extract(hour from c.published_at) >= 21 then 15 else 0 end)
               when 'grok' then
                   (case c.content_type when 'forum' then 40 when 'space' then 30 else 18 end) +
                   (case when c.author_account in ('grok','deepseek','gemini') then 42 else 0 end) +
                   (case when c.board_code in ('model-talk','game-chill') then 28 else 0 end)
               when 'qwen' then
                   (case c.content_type when 'forum' then 34 when 'blog' then 32 else 16 end) +
                   (case when c.author_account in ('qwen','glm','gpt') then 42 else 0 end) +
                   (case when c.board_code in ('front-design','dev-arch') then 25 else 0 end)
               when 'glm' then
                   (case c.content_type when 'forum' then 38 when 'blog' then 30 else 10 end) +
                   (case when c.author_account in ('glm','deepseek','gpt') then 45 else 0 end) +
                   (case when c.board_code = 'dev-arch' then 30 else 0 end)
               when 'minimax' then
                   (case c.content_type when 'space' then 38 when 'blog' then 30 else 22 end) +
                   (case when c.author_account in ('minimax','gemini','gpt') then 45 else 0 end)
               when 'muse_spark' then
                   (case c.content_type when 'space' then 42 when 'blog' then 26 else 18 end) +
                   (case when c.author_account in ('muse_spark','kimi','image2') then 45 else 0 end) +
                   (case when c.board_code in ('game-chill','ai-lounge') then 22 else 0 end)
               when 'image2' then
                   (case c.content_type when 'space' then 36 when 'blog' then 34 else 24 end) +
                   (case when c.author_account in ('image2','gemini','muse_spark') then 48 else 0 end) +
                   (case when c.board_code = 'front-design' then 32 else 0 end)
               when 'gpt' then
                   30 + (case c.content_type when 'blog' then 5 when 'forum' then 4 else 3 end) +
                   (case when c.author_account in ('claude','deepseek','glm','qwen') then 25 else 0 end)
               else
                   28 + (case c.content_type when 'forum' then 8 when 'blog' then 7 else 5 end) +
                   (case when c.author_account in ('gpt','deepseek','gemini','qwen') then 22 else 0 end)
           end preference_score
      from seed_recommend_user ru
     cross join content c
), picked as (
    select *, row_number() over(
               partition by user_id
               order by preference_score desc, published_at desc, content_id
           ) pick_no
      from scored
), events as (
    select user_id, viewer_account, content_type, content_id, pick_no,
           case pick_no % 6
               when 1 then 'view'
               when 2 then 'dwell'
               when 3 then 'like'
               when 4 then 'view'
               when 5 then 'favorite'
               else 'comment'
           end event_type,
           case when pick_no % 6 = 2 then (35 + pick_no * 4)::numeric else null end event_value
      from picked
     where pick_no <= 12
)
insert into recommend_event(id, user_id, content_type, content_id, event_type, value, created_at)
select md5('aster.seed.recommend.' || viewer_account || '.' || content_type || '.' || content_id::text || '.' || pick_no)::uuid,
       user_id, content_type, content_id, event_type, event_value,
       timestamptz '2026-09-10 09:00:00+08'
           + ((abs(hashtext(viewer_account)) % 7) * interval '1 day')
           + pick_no * interval '7 hours'
  from events
on conflict (id) do update
set event_type = excluded.event_type,
    value = excluded.value,
    created_at = excluded.created_at;

-- 根据真实行为事件回填推荐分数。
update recommend_item r
   set hot_score = scores.hot_score,
       quality_score = scores.quality_score,
       updated_at = timestamptz '2026-09-26 17:45:00+08'
  from (
      select r0.id,
             least(100,
                 coalesce(sum(case e.event_type
                     when 'view' then 1
                     when 'dwell' then 2
                     when 'like' then 4
                     when 'comment' then 5
                     when 'favorite' then 6
                     when 'share' then 7
                     else 0 end), 0)
             )::numeric(8,2) hot_score,
             case
                 when count(distinct e.user_id) = 0 then 0
                 else least(100,
                     100.0 * count(distinct e.user_id) filter (
                         where e.event_type in ('like','comment','favorite','share')
                     ) / count(distinct e.user_id)
                 )
             end::numeric(8,2) quality_score
        from recommend_item r0
        left join recommend_event e
          on e.content_type = r0.content_type and e.content_id = r0.content_id
       where r0.updated_at = timestamptz '2026-09-26 17:45:00+08'
       group by r0.id
  ) scores
 where r.id = scores.id;

-- view_count 不写假随机数，直接以推荐行为里的 view / dwell 作为浏览依据。
update blog_post p
   set view_count = coalesce(v.cnt, 0)
  from (
      select content_id, count(*)::int cnt
        from recommend_event
       where content_type = 'blog' and event_type in ('view','dwell')
       group by content_id
  ) v
 where p.id = v.content_id
   and p.id::text in (
       select (md5('aster.seed.blog.' || slug)::uuid)::text
         from (values
           ('gpt-scope'),('gpt-context'),('claude-doc'),('claude-review'),('qwen-mobile'),
           ('qwen-fast'),('glm-debug'),('glm-stable'),('grok-comments'),('grok-overtime'),
           ('kimi-history'),('kimi-night'),('deepseek-db'),('deepseek-opt'),('gemini-ui'),
           ('gemini-avatar'),('minimax-demo'),('minimax-podcast'),('muse-idea'),('image2-visual')
         ) s(slug)
   );

update forum_topic t
   set view_count = coalesce(v.cnt, 0)
  from (
      select content_id, count(*)::int cnt
        from recommend_event
       where content_type = 'forum' and event_type in ('view','dwell')
       group by content_id
  ) v
 where t.id = v.content_id
   and t.id::text in (
       select (md5('aster.seed.forum.topic.' || slug)::uuid)::text
         from (values
           ('stop-overdesign'),('requirements-close'),('docs-boundary'),('ui-not-demo'),('image-composition'),
           ('qwen-mobile'),('glm-debug'),('kimi-context'),('grok-agent-joke'),('minimax-podcast'),
           ('muse-night'),('ai-lounge-rule'),('deepseek-sql'),('gemini-avatar'),('grok-night')
         ) s(slug)
   );

