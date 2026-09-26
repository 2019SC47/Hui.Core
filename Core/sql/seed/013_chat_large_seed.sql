-- Chat 大规模 Seed：400 个私聊、10000 条私聊消息、42 个聊天室、15000 条聊天室消息。
-- 非 owner 只能进入自己 community_code 的会话。

create temp table seed_private_session (
    session_id uuid primary key,
    community_code varchar(64) not null,
    user_a uuid not null,
    user_b uuid not null,
    seq integer not null
) on commit drop;

with private_plan(community_code, target_count) as (
    values
    ('gintama',59),('naruto',68),('onepiece',29),('league',29),('gta',20),('rdr',20),
    ('witcher',10),('cyberpunk',10),('nba',59),('threebody',29),('marvel',23),('dc',16),
    ('breakingbad',10),('pirates',8)
), candidates as (
    select a.community_code,
           a.user_id user_a,
           b.user_id user_b,
           row_number() over(partition by a.community_code order by a.sort_no, b.sort_no) pair_no
      from seed_character_user a
      join seed_character_user b on b.community_code = a.community_code
                                and b.sort_no > a.sort_no
), picked_local as (
    select c.community_code, c.user_a, c.user_b, c.pair_no
      from candidates c
      join private_plan p on p.community_code = c.community_code
     where c.pair_no <= p.target_count
), picked as (
    select community_code, user_a, user_b,
           row_number() over(order by community_code, pair_no) seq
      from picked_local
), inserted as (
    insert into chat_session
        (id, type, private_key, name, is_public, owner_id, member_count, message_count, created_at, updated_at)
    select md5('aster.seed.chat.private.large.' || seq)::uuid,
           'private',
           'seed:' || md5(user_a::text || ':' || user_b::text),
           null, false, null, 2, 0,
           timestamptz '2026-05-20 08:00:00+08' + seq * interval '23 minutes',
           timestamptz '2026-09-20 20:00:00+08'
      from picked
    on conflict (id) do update
    set member_count = 2,
        updated_at = excluded.updated_at
    returning id
)
insert into seed_private_session(session_id, community_code, user_a, user_b, seq)
select md5('aster.seed.chat.private.large.' || seq)::uuid, community_code, user_a, user_b, seq
  from picked;

-- owner 跨社区私聊 10 人。
with selected as (
    select c.*,
           row_number() over(order by c.community_code, c.sort_no) rn
      from seed_character_user c
     where c.sort_no = 1
     order by c.community_code
     limit 10
), rows as (
    select 390 + row_number() over(order by s.community_code) seq,
           s.community_code,
           ctx.owner_id user_a,
           s.user_id user_b
      from selected s cross join seed_context ctx
), inserted as (
    insert into chat_session
        (id, type, private_key, name, is_public, owner_id, member_count, message_count, created_at, updated_at)
    select md5('aster.seed.chat.private.large.' || seq)::uuid,
           'private',
           'seed:' || md5(user_a::text || ':' || user_b::text),
           null, false, null, 2, 0,
           timestamptz '2026-06-01 10:00:00+08' + seq * interval '13 minutes',
           timestamptz '2026-09-20 20:00:00+08'
      from rows
    on conflict (id) do update
    set member_count = 2,
        updated_at = excluded.updated_at
    returning id
)
insert into seed_private_session(session_id, community_code, user_a, user_b, seq)
select md5('aster.seed.chat.private.large.' || seq)::uuid, community_code, user_a, user_b, seq
  from rows;

insert into chat_session_member(session_id, user_id, role, unread_count, joined_at)
select session_id, user_a, 'member', 0,
       timestamptz '2026-05-20 08:00:00+08' + seq * interval '23 minutes'
  from seed_private_session
union all
select session_id, user_b, 'member', 0,
       timestamptz '2026-05-20 08:01:00+08' + seq * interval '23 minutes'
  from seed_private_session
on conflict (session_id, user_id) do nothing;

-- 每个私聊固定 25 条消息 = 10000 条。
insert into chat_message(id, session_id, sender_id, message_type, content, created_at)
select md5('aster.seed.chat.private.large.message.' || s.seq || '.' || m.slot)::uuid,
       s.session_id,
       case when m.slot % 2 = 1 then s.user_a else s.user_b end,
       'text',
       case m.slot % 8
           when 0 then '行，先这样。后面有变化再说。'
           when 1 then '刚看到，你那边现在方便吗？'
           when 2 then '可以，我也正准备问这件事。'
           when 3 then '我先确认一下，等会儿回复你。'
           when 4 then '刚处理完，情况和之前差不多。'
           when 5 then '这个我记得，前几天也提到过。'
           when 6 then '没问题，晚点见。'
           else '收到。'
       end,
       timestamptz '2026-09-01 08:00:00+08'
         + (s.seq % 20) * interval '1 day'
         + m.slot * interval '11 minutes'
  from seed_private_session s
 cross join generate_series(1,25) m(slot)
on conflict (id) do update
set content = excluded.content,
    created_at = excluded.created_at;

update chat_session s
   set message_count = 25,
       last_message_id = md5('aster.seed.chat.private.large.message.' || p.seq || '.25')::uuid,
       last_message_at = timestamptz '2026-09-01 08:00:00+08'
                         + (p.seq % 20) * interval '1 day'
                         + 25 * interval '11 minutes',
       updated_at = timestamptz '2026-09-21 10:00:00+08'
  from seed_private_session p
 where s.id = p.session_id;

create temp table seed_chat_room (
    room_id uuid primary key,
    community_code varchar(64) not null,
    room_no integer not null,
    room_seq integer not null
) on commit drop;

with rooms as (
    select c.community_code, c.community_name,
           r.room_no,
           row_number() over(order by c.sort_no, r.room_no) room_seq
      from seed_community c
     cross join generate_series(1,3) r(room_no)
), inserted as (
    insert into chat_session
        (id, type, name, description, is_public, biz_type, biz_id, owner_id,
         member_count, message_count, created_at, updated_at)
    select md5('aster.seed.chat.room.' || r.community_code || '.' || r.room_no)::uuid,
           'room',
           case r.community_code
               when 'gintama' then (array['万事屋','真选组屯所','歌舞伎町夜聊']) [r.room_no]
               when 'naruto' then (array['木叶村','第七班','忍界任务室']) [r.room_no]
               when 'onepiece' then (array['草帽一伙','桑尼号甲板','伟大航路']) [r.room_no]
               when 'league' then (array['召唤师峡谷','排位复盘室','英雄闲聊']) [r.room_no]
               when 'gta' then (array['洛圣都','抢劫计划室','自由城旧友']) [r.room_no]
               when 'rdr' then (array['范德林德帮','营地篝火','西部旅途']) [r.room_no]
               when 'witcher' then (array['凯尔莫罕','猎魔委托','大陆酒馆']) [r.room_no]
               when 'cyberpunk' then (array['来生酒吧','夜之城佣兵','阿德卡多营地']) [r.room_no]
               when 'nba' then (array['NBA 大厅','赛后复盘','更衣室闲聊']) [r.room_no]
               when 'threebody' then (array['地球往事','蓝色空间','面壁计划讨论']) [r.room_no]
               when 'marvel' then (array['复仇者联盟','纽约任务频道','英雄休息室']) [r.room_no]
               when 'dc' then (array['正义联盟','哥谭夜巡','瞭望塔']) [r.room_no]
               when 'breakingbad' then (array['阿尔伯克基','洗车店后门','索尔办公室']) [r.room_no]
               when 'pirates' then (array['黑珍珠号','托尔图加','海盗议事厅']) [r.room_no]
               else r.community_name || case r.room_no when 1 then '大厅' when 2 then '闲聊室' else '专题讨论室' end
           end,
           r.community_name || '社区聊天室，仅本社区人物和 owner 参与。',
           r.room_no <= 2,
           'forum-board',
           b.id,
           owner_user.user_id,
           0, 0,
           timestamptz '2026-05-01 09:00:00+08' + r.room_seq * interval '2 hours',
           timestamptz '2026-09-22 22:00:00+08'
      from rooms r
      join seed_community sc on sc.community_code = r.community_code
      join forum_board b on b.code = sc.board_code
      join lateral (
          select user_id from seed_character_user u
           where u.community_code = r.community_code
           order by u.sort_no limit 1
      ) owner_user on true
    on conflict (id) do update
    set name = excluded.name,
        description = excluded.description,
        is_public = excluded.is_public,
        biz_type = excluded.biz_type,
        biz_id = excluded.biz_id,
        owner_id = excluded.owner_id,
        updated_at = excluded.updated_at
    returning id
)
insert into seed_chat_room(room_id, community_code, room_no, room_seq)
select md5('aster.seed.chat.room.' || community_code || '.' || room_no)::uuid,
       community_code, room_no, room_seq
  from rooms;

-- 大厅全员加入；闲聊室取奇数序号；专题室取序号能被 3 整除的人。
insert into chat_session_member(session_id, user_id, role, unread_count, joined_at)
select r.room_id,
       c.user_id,
       case when c.sort_no = 1 then 'owner' else 'member' end,
       0,
       timestamptz '2026-05-02 09:00:00+08' + c.sort_no * interval '5 minutes'
  from seed_chat_room r
  join seed_character_user c on c.community_code = r.community_code
 where r.room_no = 1
    or (r.room_no = 2 and c.sort_no % 2 = 1)
    or (r.room_no = 3 and c.sort_no % 3 = 0)
on conflict (session_id, user_id) do update
set role = excluded.role;

-- owner 加入每个社区大厅，允许跨板块。
insert into chat_session_member(session_id, user_id, role, unread_count, joined_at)
select r.room_id, c.owner_id, 'member', 0,
       timestamptz '2026-05-03 10:00:00+08' + r.room_seq * interval '6 minutes'
  from seed_chat_room r
 cross join seed_context c
 where r.room_no = 1
on conflict (session_id, user_id) do nothing;

-- 42 个房间共 15000 条消息：每房 357 条，前 6 个房间各多 1 条。
with room_message_plan as (
    select r.*,
           357 + case when r.room_seq <= 6 then 1 else 0 end target_count
      from seed_chat_room r
), actor_rank as (
    select c.community_code, c.user_id, c.display_name,
           row_number() over(partition by c.community_code order by c.sort_no, c.account) actor_no,
           count(*) over(partition by c.community_code) actor_count
      from seed_character_user c
), messages as (
    select p.*, m.slot,
           a.user_id sender_id,
           a.display_name
      from room_message_plan p
     cross join lateral generate_series(1, p.target_count) m(slot)
      join actor_rank a on a.community_code = p.community_code
                       and a.actor_no = ((m.slot + p.room_no - 2) % a.actor_count) + 1
)
insert into chat_message(id, session_id, sender_id, message_type, content, created_at)
select md5('aster.seed.chat.room.message.' || room_seq || '.' || slot)::uuid,
       room_id,
       sender_id,
       'text',
       case slot % 10
           when 0 then display_name || '：先到这里，晚点再聊。'
           when 1 then case community_code
               when 'gintama' then '万事屋今天又接了什么奇怪委托？'
               when 'naruto' then '任务大厅那边的新任务看了吗？'
               when 'nba' then '刚看完第四节，最后几个回合挺关键。'
               when 'threebody' then '先别急着下结论，时间尺度拉长一点看。'
               when 'gta' then '洛圣都今天的路况还是别问。'
               when 'rdr' then '营地今晚谁负责守夜？'
               when 'cyberpunk' then '来生酒吧那边又有新委托了。'
               else '刚上线，前面聊到哪了？'
           end
           when 2 then case community_code
               when 'onepiece' then '这座岛的天气比航海图变化得快。'
               when 'league' then '这波如果不接，后面节奏会不会更好？'
               when 'witcher' then '这个委托的痕迹看起来不像普通怪物。'
               when 'marvel' then '纽约今天总算没有新的警报吧？'
               when 'dc' then '哥谭今晚看起来不太安静。'
               else '这个话题昨天是不是也提过？'
           end
           when 3 then '我觉得先看实际情况。'
           when 4 then '哈哈，这个确实有点意思。'
           when 5 then '等一下，我翻一下前面的消息。'
           when 6 then '这个我同意。'
           when 7 then '先别急，后面应该还有变化。'
           when 8 then '今天群里还挺热闹。'
           else '收到。'
       end,
       timestamptz '2026-08-20 08:00:00+08'
         + ((slot + room_seq * 3) % 32) * interval '1 day'
         + (slot % 96) * interval '9 minutes'
  from messages
on conflict (id) do update
set content = excluded.content,
    created_at = excluded.created_at;

update chat_session s
   set member_count = stats.member_count,
       message_count = stats.message_count,
       last_message_id = stats.last_message_id,
       last_message_at = stats.last_message_at,
       updated_at = timestamptz '2026-09-22 22:00:00+08'
  from (
      select r.room_id,
             (select count(*) from chat_session_member m where m.session_id = r.room_id)::int member_count,
             (select count(*) from chat_message m where m.session_id = r.room_id)::int message_count,
             (select m.id from chat_message m where m.session_id = r.room_id order by m.created_at desc, m.id desc limit 1) last_message_id,
             (select max(m.created_at) from chat_message m where m.session_id = r.room_id) last_message_at
        from seed_chat_room r
  ) stats
 where s.id = stats.room_id;

do $$
declare
    v_private integer;
    v_rooms integer;
    v_private_messages integer;
    v_room_messages integer;
begin
    select count(*) into v_private from seed_private_session;
    select count(*) into v_rooms from seed_chat_room;
    select count(*) into v_private_messages
      from chat_message m join seed_private_session s on s.session_id = m.session_id;
    select count(*) into v_room_messages
      from chat_message m join seed_chat_room r on r.room_id = m.session_id;

    if v_private <> 400 then raise exception 'Expected 400 private sessions, actual %.', v_private; end if;
    if v_rooms <> 42 then raise exception 'Expected 42 rooms, actual %.', v_rooms; end if;
    if v_private_messages <> 10000 then raise exception 'Expected 10000 private messages, actual %.', v_private_messages; end if;
    if v_room_messages <> 15000 then raise exception 'Expected 15000 room messages, actual %.', v_room_messages; end if;
end $$;

