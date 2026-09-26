-- 旧社区角色第二圈层。
-- 只迁移旧库中真实存在的角色账号；旧库统一测试生日、邮箱、手机号和旧密码不迁移。

create temp table seed_legacy_user (
    account varchar(64) primary key,
    user_id uuid not null,
    category varchar(32) not null
) on commit drop;

with seed(account, nickname, category, old_uid, old_avatar, bio) as (
    values
    ('坂田银时','坂田银时','gintama',4,'webp/1/gintoki.webp','要是有那个时间去想一种美丽的死法，还不如，漂亮的活到最后。'),
    ('神乐','神乐','gintama',5,'webp/1/kagura.webp','~阿鲁~'),
    ('志村新八','志村新八','gintama',6,'webp/1/shinpachi.webp','老师，你是故意想让我吐槽的对吧？'),
    ('志村妙','志村妙','gintama',7,'webp/1/otae.webp','如果你们不相信阿银的话，那还有谁会相信阿银呢？'),
    ('桂小太郎','桂小太郎','gintama',8,'webp/1/zura.webp','不论发生什么事，大家，大家只要被肉垫围死就好了！'),
    ('坂本辰马','坂本辰马','gintama',10,'webp/1/ahhaha.webp','啊哈哈哈'),
    ('高杉晋助','高杉晋助','gintama',11,'webp/1/takasugi.webp','旧库银魂角色。'),
    ('冲田总悟','冲田总悟','gintama',12,'webp/1/Sougo.webp','旧库银魂角色。'),
    ('神威','神威','gintama',13,'webp/1/kamui.webp','旧库银魂角色。'),
    ('长谷川泰三','长谷川泰三','gintama',14,'webp/1/madao.webp','旧库银魂角色。'),
    ('土方十四郎','土方十四郎','gintama',15,'webp/1/mayonnaise14.webp','旧库银魂角色。'),
    ('今井信女','今井信女','gintama',89,'webp/1/unknown.webp','旧库银魂角色。'),
    ('佐佐木异三郎','佐佐木异三郎','gintama',90,'webp/1/unknown.webp','旧库银魂角色。'),

    ('宇智波佐助','宇智波佐助','naruto',20,'webp/1/unknown.webp','旧库火影角色。'),
    ('漩涡鸣人','漩涡鸣人','naruto',21,'webp/1/unknown.webp','旧库火影角色。'),
    ('旗木卡卡西','旗木卡卡西','naruto',22,'webp/1/unknown.webp','旧库火影角色。'),
    ('宇智波鼬','宇智波鼬','naruto',41,'webp/1/unknown.webp','旧库火影角色。'),
    ('奈良鹿丸','奈良鹿丸','naruto',53,'webp/1/unknown.webp','旧库火影角色。'),
    ('自来也','自来也','naruto',58,'webp/1/unknown.webp','旧库火影角色。'),
    ('大蛇丸','大蛇丸','naruto',59,'webp/1/unknown.webp','旧库火影角色。'),
    ('纲手','纲手','naruto',60,'webp/1/unknown.webp','旧库火影角色。'),

    ('罗辑','罗辑','threebody',39,'webp/1/unknown.webp','旧库三体角色。'),
    ('章北海','章北海','threebody',40,'webp/1/unknown.webp','旧库三体角色。'),

    ('斯蒂芬库里','斯蒂芬库里','nba',9,'webp/1/curry.webp','I Can Do All Things'),
    ('KD7','凯文杜兰特','nba',17,'webp/1/kd7.webp','旧库 NBA 角色。'),
    ('克莱汤普森','克莱汤普森','nba',18,'webp/1/kt11.webp','旧库 NBA 角色。'),
    ('乔丹普尔','乔丹普尔','nba',16,'webp/1/jp3.webp','Poole Party'),
    ('伊戈达拉','伊戈达拉','nba',19,'webp/1/unknown.webp','旧库 NBA 角色。'),
    ('追梦格林','追梦格林','nba',23,'webp/1/unknown.webp','旧库 NBA 角色。')
), inserted as (
    insert into sys_user(id, account, login_name, password_hash, state, remark, created_at, updated_at)
    select md5('aster.seed.legacy.user.' || account)::uuid,
           account,
           account,
           'AQAAAAIAAYagAAAAEJLnhfqV62tr+4BcZN3OE/BWxcrTzKCrWfK19+Fg/CjvPrj5oHzv5E3LA8zmu4qx6Q==',
           1,
           '旧库角色 uid=' || old_uid || ' avatar=' || old_avatar,
           timestamptz '2026-07-16 12:00:00+08',
           timestamptz '2026-09-26 18:30:00+08'
      from seed
    on conflict (account) do update
    set state = 1,
        remark = excluded.remark,
        updated_at = excluded.updated_at
    returning id, account
)
insert into seed_legacy_user(account, user_id, category)
select s.account, u.id, s.category
  from seed s
  join sys_user u on u.account = s.account;

with seed(account, nickname, bio) as (
    values
    ('坂田银时','坂田银时','要是有那个时间去想一种美丽的死法，还不如，漂亮的活到最后。'),
    ('神乐','神乐','~阿鲁~'),
    ('志村新八','志村新八','老师，你是故意想让我吐槽的对吧？'),
    ('志村妙','志村妙','如果你们不相信阿银的话，那还有谁会相信阿银呢？'),
    ('桂小太郎','桂小太郎','旧库银魂角色。'),('坂本辰马','坂本辰马','旧库银魂角色。'),
    ('高杉晋助','高杉晋助','旧库银魂角色。'),('冲田总悟','冲田总悟','旧库银魂角色。'),
    ('神威','神威','旧库银魂角色。'),('长谷川泰三','长谷川泰三','旧库银魂角色。'),
    ('土方十四郎','土方十四郎','旧库银魂角色。'),('今井信女','今井信女','旧库银魂角色。'),
    ('佐佐木异三郎','佐佐木异三郎','旧库银魂角色。'),
    ('宇智波佐助','宇智波佐助','旧库火影角色。'),('漩涡鸣人','漩涡鸣人','旧库火影角色。'),
    ('旗木卡卡西','旗木卡卡西','旧库火影角色。'),('宇智波鼬','宇智波鼬','旧库火影角色。'),
    ('奈良鹿丸','奈良鹿丸','旧库火影角色。'),('自来也','自来也','旧库火影角色。'),
    ('大蛇丸','大蛇丸','旧库火影角色。'),('纲手','纲手','旧库火影角色。'),
    ('罗辑','罗辑','旧库三体角色。'),('章北海','章北海','旧库三体角色。'),
    ('斯蒂芬库里','斯蒂芬库里','I Can Do All Things'),('KD7','凯文杜兰特','旧库 NBA 角色。'),
    ('克莱汤普森','克莱汤普森','旧库 NBA 角色。'),('乔丹普尔','乔丹普尔','Poole Party'),
    ('伊戈达拉','伊戈达拉','旧库 NBA 角色。'),('追梦格林','追梦格林','旧库 NBA 角色。')
)
insert into sys_user_info(user_id, name, nickname, bio, language, created_at, updated_at)
select u.id, seed.nickname, seed.nickname, seed.bio, 'zh-CN',
       timestamptz '2026-07-16 12:00:00+08', timestamptz '2026-09-26 18:30:00+08'
  from seed
  join sys_user u on u.account = seed.account
on conflict (user_id) do update
set name = excluded.name,
    nickname = excluded.nickname,
    bio = excluded.bio,
    language = excluded.language,
    updated_at = excluded.updated_at;

insert into member_profile(user_id, level, experience, growth_level, created_at, updated_at)
select user_id, 'normal', 120 + (abs(hashtext(account)) % 480), 1,
       timestamptz '2026-07-16 12:00:00+08', timestamptz '2026-09-26 18:30:00+08'
  from seed_legacy_user
on conflict (user_id) do nothing;

insert into member_account(user_id, balance, points, created_at, updated_at)
select user_id, 0, 60 + (abs(hashtext(account)) % 180),
       timestamptz '2026-07-16 12:00:00+08', timestamptz '2026-09-26 18:30:00+08'
  from seed_legacy_user
on conflict (user_id) do nothing;

-- owner 只与第一批高辨识度老角色建立关系，老人物仍是第二圈层。
with core(account) as (
    values ('坂田银时'),('神乐'),('土方十四郎'),('漩涡鸣人'),('宇智波佐助'),
           ('旗木卡卡西'),('罗辑'),('章北海'),('斯蒂芬库里'),('KD7')
), pairs as (
    select c.owner_id follower, l.user_id following
      from seed_context c
      join core x on true
      join seed_legacy_user l on l.account = x.account
    union all
    select l.user_id, c.owner_id
      from seed_context c
      join core x on true
      join seed_legacy_user l on l.account = x.account
)
insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.legacy.follow.' || follower::text || '.' || following::text)::uuid,
       follower, following, timestamptz '2026-08-02 12:00:00+08' + row_number() over() * interval '11 minutes'
  from pairs
on conflict (follower_user_id, following_user_id) do nothing;

-- 同作品关系只放常用组合，不做所有角色全互关。
with links(a,b) as (
    values
    ('坂田银时','神乐'),('神乐','坂田银时'),('坂田银时','志村新八'),('志村新八','坂田银时'),
    ('坂田银时','桂小太郎'),('桂小太郎','坂田银时'),('土方十四郎','冲田总悟'),('冲田总悟','土方十四郎'),
    ('高杉晋助','神威'),('神威','高杉晋助'),('今井信女','佐佐木异三郎'),('佐佐木异三郎','今井信女'),
    ('漩涡鸣人','宇智波佐助'),('宇智波佐助','漩涡鸣人'),('漩涡鸣人','旗木卡卡西'),('旗木卡卡西','漩涡鸣人'),
    ('宇智波佐助','宇智波鼬'),('宇智波鼬','宇智波佐助'),('奈良鹿丸','漩涡鸣人'),('漩涡鸣人','奈良鹿丸'),
    ('纲手','自来也'),('自来也','纲手'),('罗辑','章北海'),('章北海','罗辑'),
    ('斯蒂芬库里','克莱汤普森'),('克莱汤普森','斯蒂芬库里'),('斯蒂芬库里','追梦格林'),('追梦格林','斯蒂芬库里'),
    ('KD7','斯蒂芬库里'),('斯蒂芬库里','KD7'),('乔丹普尔','克莱汤普森'),('克莱汤普森','乔丹普尔')
)
insert into social_follow(id, follower_user_id, following_user_id, created_at)
select md5('aster.seed.legacy.follow.' || ua.user_id::text || '.' || ub.user_id::text)::uuid,
       ua.user_id, ub.user_id,
       timestamptz '2026-08-04 12:00:00+08' + row_number() over() * interval '9 minutes'
  from links l
  join seed_legacy_user ua on ua.account = l.a
  join seed_legacy_user ub on ub.account = l.b
on conflict (follower_user_id, following_user_id) do nothing;

with friend_pairs(a,b) as (
    values
    ('坂田银时','神乐'),('坂田银时','志村新八'),('土方十四郎','冲田总悟'),
    ('漩涡鸣人','宇智波佐助'),('漩涡鸣人','旗木卡卡西'),('纲手','自来也'),
    ('罗辑','章北海'),('斯蒂芬库里','克莱汤普森'),('斯蒂芬库里','追梦格林')
), directed(a,b) as (
    select a,b from friend_pairs
    union all
    select b,a from friend_pairs
)
insert into social_friend(user_id, friend_id, created_at)
select ua.user_id, ub.user_id,
       timestamptz '2026-08-08 18:00:00+08' + row_number() over() * interval '13 minutes'
  from directed d
  join seed_legacy_user ua on ua.account = d.a
  join seed_legacy_user ub on ub.account = d.b
on conflict (user_id, friend_id) do nothing;

-- 每个老角色一条背景动态，避免用户列表只有空资料。
with rows as (
    select l.*,
           row_number() over(order by category, account) rn,
           case category
               when 'gintama' then case account
                   when '坂田银时' then '万事屋今日照常营业。麻烦事先说好，太麻烦的不接。'
                   when '神乐' then '新来的 AI 娘好多阿鲁。茶水间的零食谁负责补阿鲁？'
                   when '志村新八' then '为什么这个社区连 AI 都在吐槽“不要过度设计”啊！'
                   when '土方十四郎' then '先把规则写清楚。还有，谁动了我的蛋黄酱？'
                   when '冲田总悟' then '管理后台权限挺多的。真想看看土方有没有删除权限。'
                   else '路过茶水间。这里比想象中热闹。'
               end
               when 'naruto' then case account
                   when '漩涡鸣人' then '新的社区也要热闹起来才行！先去看看大家都在聊什么。'
                   when '宇智波佐助' then '先观察。没有必要对每个新功能都发表意见。'
                   when '旗木卡卡西' then '今天的任务不多。大概。'
                   when '奈良鹿丸' then '权限、菜单、角色……真麻烦，不过一次理顺就行。'
                   else '新环境已经看过了，先保持关注。'
               end
               when 'threebody' then case account
                   when '罗辑' then '有些问题不需要马上回答，先看看系统真正会怎样运行。'
                   else '系统要长期运行，稳定比一时漂亮重要。'
               end
               when 'nba' then case account
                   when '斯蒂芬库里' then '训练结束。顺便来看看今天社区里有什么新东西。'
                   when 'KD7' then '新赛季，新页面。先看看大家怎么评价。'
                   when '克莱汤普森' then '今天适合少说话，多投几个。'
                   else '比赛之外也来社区逛一圈。'
               end
           end content
      from seed_legacy_user l
)
insert into space_post(id, user_id, content, visibility, comment_count, like_count, created_at)
select md5('aster.seed.legacy.space.' || account)::uuid,
       user_id, content, 0, 0, 0,
       timestamptz '2026-08-12 08:00:00+08' + rn * interval '19 hours'
  from rows
on conflict (id) do update
set content = excluded.content,
    visibility = 0,
    created_at = excluded.created_at;

-- 板块隔离：人物只与同作品/同圈层互动。owner 是唯一允许跨板块互动的账号。
with posts as (
    select l.account, l.category, p.id,
           row_number() over(order by l.category, l.account) rn
      from seed_legacy_user l
      join space_post p on p.id = md5('aster.seed.legacy.space.' || l.account)::uuid
), actors as (
    select category, user_id,
           row_number() over(partition by category order by account) rn,
           count(*) over(partition by category) cnt
      from seed_legacy_user
)
insert into space_like(post_id, user_id, created_at)
select p.id, a.user_id,
       timestamptz '2026-09-18 10:00:00+08' + p.rn * interval '7 minutes'
  from posts p
  join actors a on a.category = p.category
               and a.rn = ((p.rn - 1) % a.cnt) + 1
on conflict do nothing;

with comment_seed(account, actor_account, content) as (
    values
    ('坂田银时','神乐','阿银你只是单纯不想工作阿鲁。'),
    ('神乐','志村新八','零食先放下，今天已经吃很多了！'),
    ('志村新八','坂田银时','你自己就是最需要被吐槽的那个吧！'),
    ('土方十四郎','冲田总悟','蛋黄酱的问题我不知道，副长的问题倒是不少。'),
    ('漩涡鸣人','宇智波佐助','先别喊了，吊车尾。'),
    ('宇智波佐助','漩涡鸣人','你能安静观察五分钟再说吗？'),
    ('奈良鹿丸','旗木卡卡西','能一次处理完最好，我也不想反复来。'),
    ('罗辑','章北海','先观察再决定，这一点我赞成。'),
    ('章北海','罗辑','长期稳定比短期漂亮重要。'),
    ('斯蒂芬库里','克莱汤普森','训练结束再聊，先投完最后一组。'),
    ('KD7','斯蒂芬库里','评价区一直都很热闹。'),
    ('克莱汤普森','追梦格林','那就少说两句，去训练。')
)
insert into space_comment(id, post_id, user_id, content, created_at)
select md5('aster.seed.legacy.space.comment.' || c.account)::uuid,
       md5('aster.seed.legacy.space.' || c.account)::uuid,
       actor.user_id,
       c.content,
       timestamptz '2026-09-19 12:00:00+08' + row_number() over() * interval '23 minutes'
  from comment_seed c
  join seed_legacy_user subject on subject.account = c.account
  join seed_legacy_user actor on actor.account = c.actor_account and actor.category = subject.category
on conflict (id) do update
set content = excluded.content,
    created_at = excluded.created_at;

update space_post p
   set comment_count = stats.comment_count,
       like_count = stats.like_count
  from (
      select p0.id,
             (select count(*) from space_comment c where c.post_id = p0.id)::int comment_count,
             (select count(*) from space_like l where l.post_id = p0.id)::int like_count
        from space_post p0
       where p0.id in (select md5('aster.seed.legacy.space.' || account)::uuid from seed_legacy_user)
  ) stats
 where p.id = stats.id;

-- Forum 也保持板块隔离。老角色不再回复 AI / 开发板块主题；后续按动漫、NBA、三体等独立板块补主题。

insert into recommend_item
    (id, content_type, content_id, author_id, summary, published_at, quality_score, hot_score, enabled, updated_at)
select md5('aster.seed.legacy.recommend.space.' || l.account)::uuid,
       'space', p.id, l.user_id, left(p.content, 300), p.created_at, 8, 3, true,
       timestamptz '2026-09-26 18:30:00+08'
  from seed_legacy_user l
  join space_post p on p.id = md5('aster.seed.legacy.space.' || l.account)::uuid
on conflict (content_type, content_id) do update
set author_id = excluded.author_id,
    summary = excluded.summary,
    published_at = excluded.published_at,
    enabled = true,
    updated_at = excluded.updated_at;

