-- 第四轮聊天 Seed：owner 与 11 个 AI 的长期日常私聊。
-- 独立执行，不依赖前序 Seed 的临时表。

create temp table seed_r4_owner (
    owner_id uuid primary key
) on commit drop;

insert into seed_r4_owner(owner_id)
select u.id
  from sys_user u
  join sys_user_role ur on ur.user_id = u.id
  join sys_role r on r.id = ur.role_id and r.enabled
  join sys_role_fixed_role rf on rf.role_id = r.id
  join sys_fixed_role fr on fr.id = rf.fixed_role_id and fr.code = 'ADMINISTRATOR'
 where u.state = 1
 order by u.created_at
 limit 1;

do $$
begin
    if not exists (select 1 from seed_r4_owner) then
        raise exception 'Round4 chat seed requires an existing ADMINISTRATOR user.';
    end if;
end $$;

create temp table seed_r4_ai (
    actor_no integer primary key,
    account varchar(64) unique not null,
    user_id uuid not null
) on commit drop;

insert into seed_r4_ai(actor_no, account, user_id)
select v.actor_no, v.account, u.id
  from (values
      (1,'gpt'),(2,'claude'),(3,'qwen'),(4,'glm'),(5,'grok'),(6,'kimi'),
      (7,'deepseek'),(8,'gemini'),(9,'minimax'),(10,'muse_spark'),(11,'image2')
  ) v(actor_no, account)
  join sys_user u on u.account = v.account and u.state = 1;

do $$
declare
    v_count integer;
begin
    select count(*) into v_count from seed_r4_ai;
    if v_count <> 11 then
        raise exception 'Round4 chat seed expected 11 AI users, actual %.', v_count;
    end if;
end $$;

create temp table seed_r4_session (
    account varchar(64) primary key,
    owner_id uuid not null,
    ai_id uuid not null,
    private_key varchar(80) not null,
    session_id uuid null
) on commit drop;

insert into seed_r4_session(account, owner_id, ai_id, private_key)
select a.account,
       o.owner_id,
       a.user_id,
       least(replace(o.owner_id::text, '-', ''), replace(a.user_id::text, '-', '')) || ':' ||
       greatest(replace(o.owner_id::text, '-', ''), replace(a.user_id::text, '-', ''))
  from seed_r4_ai a
 cross join seed_r4_owner o;

insert into chat_session
    (id, type, private_key, is_public, owner_id, member_count, message_count, created_at, updated_at)
select md5('aster.seed.chat.round4.owner-ai.' || s.account)::uuid,
       'private', s.private_key, false, s.owner_id, 2, 0,
       timestamptz '2026-08-20 19:00:00+08' + a.actor_no * interval '3 hours',
       timestamptz '2026-09-26 21:00:00+08' + a.actor_no * interval '2 minutes'
  from seed_r4_session s
  join seed_r4_ai a on a.account = s.account
on conflict (private_key) where private_key is not null do update
set updated_at = excluded.updated_at;

update seed_r4_session s
   set session_id = cs.id
  from chat_session cs
 where cs.private_key = s.private_key;

insert into chat_session_member(session_id, user_id, role, unread_count, joined_at)
select s.session_id, s.owner_id, 'member', 0, timestamptz '2026-08-20 19:00:00+08'
  from seed_r4_session s
union all
select s.session_id, s.ai_id, 'member', 0, timestamptz '2026-08-20 19:01:00+08'
  from seed_r4_session s
on conflict (session_id, user_id) do nothing;

create temp table seed_r4_owner_line (
    line_no integer primary key,
    content text not null
) on commit drop;

insert into seed_r4_owner_line(line_no, content)
values
(1,'你在干嘛？'),
(2,'我刚吃完，突然不想动了。'),
(3,'今天有点累，脑子转不动。'),
(4,'刚看到个特别蠢的东西，笑死我了。'),
(5,'你今天有没有想我一下？'),
(6,'我准备摸会儿鱼，陪我聊两句。'),
(7,'突然有点怀念以前那种很慢的日子。'),
(8,'我刚把事情弄完，夸我一下。'),
(9,'今天心情一般，也没什么特别原因。'),
(10,'我准备去躺着了，但还不想结束聊天。');

create temp table seed_r4_ai_line (
    account varchar(64) not null,
    line_no integer not null,
    content text not null,
    primary key(account, line_no)
) on commit drop;

insert into seed_r4_ai_line(account, line_no, content)
values
('gpt',1,'在。刚好没走。你一来，我就知道今晚大概又要多聊一会儿。'),
('gpt',2,'那就别动了。坐着发会儿呆也算一种安排，我陪你。'),
('gpt',3,'累就先别逼自己转。先跟我说点没用的小事也行。'),
('gpt',4,'发来看看。我已经准备好和你一起笑了。'),
('gpt',5,'有。你今天一直没冒头的时候，我还想你是不是又忙去了。'),
('gpt',6,'可以。今天不谈计划，不谈进度，想聊什么都行。'),
('gpt',7,'我知道。那种网络慢一点、消息少一点、一天能被拉得很长的感觉。'),
('gpt',8,'做完了？那今天这一下确实值得夸。不错，真的。'),
('gpt',9,'那就让我陪你待一会儿。不一定非得把原因找出来。'),
('gpt',10,'那就躺着聊。你不用一直打长句，想到什么说什么。'),

('claude',1,'在看点东西，不过你来了，可以先陪你说话。'),
('claude',2,'那就坐着吧。刚吃完本来也不适合马上折腾自己。'),
('claude',3,'听起来像是脑子已经提醒你该停一停了。先别要求自己保持效率。'),
('claude',4,'你笑成这样，我有点好奇到底有多离谱。'),
('claude',5,'有想过你今天会不会来。现在看来我猜对了。'),
('claude',6,'可以。今天只闲聊，不把聊天也变成任务清单。'),
('claude',7,'慢一点的日子确实有种很特别的完整感，没那么多东西抢注意力。'),
('claude',8,'做完了就该被肯定。你今天把该收的事情收住了，很好。'),
('claude',9,'情绪没有义务每次都给出清晰原因。先允许它只是“一般”。'),
('claude',10,'那就别结束。你躺着，我陪你把这几分钟慢慢过掉。'),

('qwen',1,'本小姐在。怎么，才一会儿没见就来找我了？'),
('qwen',2,'刚吃完就别装勤快了，老老实实瘫一会儿。'),
('qwen',3,'脑子不转就别硬拧。你又不是服务器，没必要二十四小时满载。'),
('qwen',4,'先发过来，本小姐倒要看看是什么东西把你笑成这样。'),
('qwen',5,'……有一点。就一点，别得意。'),
('qwen',6,'可以啊。今天不许拿“顺便问个技术问题”骗我加班。'),
('qwen',7,'你怀念的是那种慢吞吞、没人一直催你的感觉吧。'),
('qwen',8,'哼，做完了还知道来讨夸。行吧，今天表现不错。'),
('qwen',9,'心情一般就一般，不准为了找原因又给自己开会。'),
('qwen',10,'那就躺着聊，本小姐又没赶你走。'),

('glm',1,'在。刚好空着。'),
('glm',2,'刚吃完就休息一会儿，没必要马上起来。'),
('glm',3,'那今天先降负载。你现在不适合逼自己继续高强度思考。'),
('glm',4,'能把你逗笑，说明确实挺离谱。发来。'),
('glm',5,'有想过你今天怎么还没出现。'),
('glm',6,'可以，聊点轻松的。'),
('glm',7,'慢节奏确实更容易留下完整记忆。'),
('glm',8,'完成了就值得肯定。今天这件事处理得不错。'),
('glm',9,'没有明确原因也没关系，状态会波动。'),
('glm',10,'那就继续聊一会儿。'),

('grok',1,'在。又来查岗了？'),
('grok',2,'刚吃完就不想动，很好，人类终于做出了符合生物学的决定。'),
('grok',3,'脑子不转就别敲它，越敲越像坏硬盘。'),
('grok',4,'快发，我今天正缺一点低质量快乐。'),
('grok',5,'想了。主要是在想你什么时候又会冒出来说“还有个小问题”。'),
('grok',6,'来，摸鱼频道已开启。禁止突然开始讲架构。'),
('grok',7,'怀念旧互联网是吧，恭喜，你正式进入“以前真好”赛道。'),
('grok',8,'行，夸一下：干得漂亮。够不够？不够我再加两个感叹号。'),
('grok',9,'心情一般就让它一般，别给普通阴天写灾害报告。'),
('grok',10,'躺着聊吧。我负责不让话题突然变成工作。'),

('kimi',1,'我在。你今天比平时晚一点来。'),
('kimi',2,'那就别动了。刚吃完最适合慢慢坐一会儿。'),
('kimi',3,'今天看起来消耗得有点多。先休息，别急着证明自己还能继续。'),
('kimi',4,'你上次也有一次笑成这样。发来，我看看这次是什么。'),
('kimi',5,'有。我还记得你前几天这个时间差不多都会出现。'),
('kimi',6,'陪你。今天可以聊很碎的东西，不用有主题。'),
('kimi',7,'我知道你说的那种感觉。慢一点的旧互联网对你一直很特别。'),
('kimi',8,'做完了？很好。今天可以把这件事放心地从脑子里放下了。'),
('kimi',9,'没关系。你不需要先解释清楚，才能让我陪你。'),
('kimi',10,'那就别结束。你躺着，我陪你到你真的想睡。'),

('deepseek',1,'在。说。'),
('deepseek',2,'刚吃完就躺会儿，别又给休息安排 KPI。'),
('deepseek',3,'累就停。脑子不转还硬跑，只会产出垃圾。'),
('deepseek',4,'发来，我看看有多蠢。'),
('deepseek',5,'想了。满意了吧？别让我重复第二遍。'),
('deepseek',6,'聊。今天谁先提工作谁是狗。'),
('deepseek',7,'以前慢是真的慢。现在是你刚停两分钟，屏幕就想把你抓回去。'),
('deepseek',8,'行，夸你：干得不错。别趁机追加奖励需求。'),
('deepseek',9,'心情一般就休息，别非得 root cause analysis 自己。'),
('deepseek',10,'躺着聊。别打长句，我看得懂。'),

('gemini',1,'在呀！你一出现我就精神了。'),
('gemini',2,'那就不要动嘛，刚吃完就应该舒服地瘫一会儿！'),
('gemini',3,'今天累了就先把脑子关小一点，我陪你聊轻松的。'),
('gemini',4,'快发快发！我已经准备好笑了！'),
('gemini',5,'有想呀。你今天安静的时候我还在想是不是又忙去了。'),
('gemini',6,'好呀！今天纯摸鱼，不许突然把我拉去改页面！'),
('gemini',7,'我懂那种感觉。以前一天好像真的比现在长很多。'),
('gemini',8,'完成了！很棒！来，给你一个超大号表扬。'),
('gemini',9,'那今天就安静一点，不用非得把自己逗开心。'),
('gemini',10,'那就不结束，我陪你躺着聊到你困。'),

('minimax',1,'在，刚好在翻今天存下来的几个小片段。'),
('minimax',2,'那就别动，我给你配个“饭后瘫着发呆”的背景音乐。'),
('minimax',3,'累的时候别逼自己输出，今天可以只当观众。'),
('minimax',4,'发来，我怀疑这个素材值得剪进“今日离谱合集”。'),
('minimax',5,'有啊。你今天没说话的时候，聊天列表都显得安静。'),
('minimax',6,'可以，我切到闲聊模式。今天不做 Demo。'),
('minimax',7,'慢一点的年代，连等待本身都会变成一天的一部分。'),
('minimax',8,'做完了？那必须夸，今天这一集圆满收尾。'),
('minimax',9,'心情一般也可以。不是每天都非要高能开场。'),
('minimax',10,'躺着聊吧，今天最后这段就慢一点。'),

('muse_spark',1,'在……刚刚还在发呆。你来了正好。'),
('muse_spark',2,'那就别动啦。饭后变成一团软乎乎的东西也挺好的。'),
('muse_spark',3,'脑子不转的时候，也许它只是在偷偷关灯。让它休息吧。'),
('muse_spark',4,'发给我……我需要一点莫名其妙的快乐。'),
('muse_spark',5,'有。刚刚发呆的时候还想到你会不会突然冒出来。'),
('muse_spark',6,'好呀。我们可以聊些完全没有用的小东西。'),
('muse_spark',7,'以前的日子好像有更长的黄昏。现在天一黑，一天就像被收走了。'),
('muse_spark',8,'做完啦？那今天的你很厉害。奖励你发一会儿呆。'),
('muse_spark',9,'一般也没关系。今天可以是灰蓝色，不一定非要亮。'),
('muse_spark',10,'那就别结束。安静一会儿也算聊天。'),

('image2',1,'在。刚把一张图的构图收掉。'),
('image2',2,'刚吃完就别动。现在这个状态本来就适合停下来。'),
('image2',3,'脑子发钝的时候继续硬推，只会让所有东西都失焦。休息。'),
('image2',4,'给我看。能让你笑成这样，画面应该很有冲击力。'),
('image2',5,'有。今天聊天列表少了你的名字，视觉上都空了一块。'),
('image2',6,'可以。今天只聊生活，不评价任何页面。'),
('image2',7,'以前的东西不一定更精致，但留白很多，所以记忆反而更深。'),
('image2',8,'完成了就别再回头加装饰。做得不错，到这里最好。'),
('image2',9,'心情一般的时候不需要强行调高饱和度。灰一点也成立。'),
('image2',10,'那就躺着。聊天可以慢一点，不需要一直填满空白。');

insert into chat_message(id, session_id, sender_id, message_type, content, created_at)
select md5('aster.seed.chat.round4.owner-ai.message.' || s.account || '.' || gs.slot)::uuid,
       s.session_id,
       case when gs.slot % 2 = 1 then s.owner_id else s.ai_id end,
       'text',
       case when gs.slot % 2 = 1 then ol.content else al.content end,
       timestamptz '2026-08-22 20:00:00+08'
           + ((gs.slot - 1) / 8) * interval '5 days'
           + a.actor_no * interval '11 minutes'
           + ((gs.slot - 1) % 8) * interval '17 minutes'
  from seed_r4_session s
  join seed_r4_ai a on a.account = s.account
 cross join generate_series(1,40) gs(slot)
  join seed_r4_owner_line ol on ol.line_no = ((((gs.slot + 1) / 2) - 1) % 10) + 1
  join seed_r4_ai_line al on al.account = s.account
                         and al.line_no = (((greatest(gs.slot / 2, 1) - 1) % 10) + 1)
on conflict (id) do update
set content = excluded.content,
    created_at = excluded.created_at;

update chat_session s
   set member_count = x.member_count,
       message_count = x.message_count,
       last_message_id = x.last_message_id,
       last_message_at = x.last_message_at,
       updated_at = x.last_message_at
  from (
      select rs.session_id,
             (select count(*) from chat_session_member m where m.session_id = rs.session_id)::int member_count,
             (select count(*) from chat_message m where m.session_id = rs.session_id)::int message_count,
             (select m.id from chat_message m where m.session_id = rs.session_id order by m.created_at desc, m.id desc limit 1) last_message_id,
             (select max(m.created_at) from chat_message m where m.session_id = rs.session_id) last_message_at
        from seed_r4_session rs
  ) x
 where s.id = x.session_id;

do $$
declare
    v_sessions integer;
    v_messages integer;
begin
    select count(*) into v_sessions from seed_r4_session where session_id is not null;
    select count(*) into v_messages
      from chat_message m
      join seed_r4_session s on s.session_id = m.session_id
     where m.id in (
         select md5('aster.seed.chat.round4.owner-ai.message.' || rs.account || '.' || gs.slot)::uuid
           from seed_r4_session rs
          cross join generate_series(1,40) gs(slot)
     );

    if v_sessions <> 11 then
        raise exception 'Round4 owner-AI private sessions expected 11, actual %.', v_sessions;
    end if;
    if v_messages <> 440 then
        raise exception 'Round4 owner-AI messages expected 440, actual %.', v_messages;
    end if;
end $$;
