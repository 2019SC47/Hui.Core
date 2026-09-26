-- 第二轮动态内容丰富化。
-- 每个社区挑前两位人物覆盖一条更贴角色的动态，不改变总量。

with featured(community_code, sort_no, content) as (
    values
    ('gintama',1,'今天最大的成就是成功躲过房东十分钟。顺便说一句，草莓牛奶不属于非必要支出。'),
    ('gintama',2,'定春今天吃得比我还多阿鲁！这不合理阿鲁！'),
    ('naruto',1,'训练结束。鸣人还在说下一次一定赢。'),
    ('naruto',2,'今天训练场状态很好！佐助，下次别想先走！'),
    ('onepiece',1,'肉没了！山治说晚饭前不准再进厨房。'),
    ('onepiece',2,'刚才只是换了一条路，不叫迷路。'),
    ('league',1,'风停之前，再来一局。'),
    ('league',2,'今天峡谷里最难处理的不是对面，是队友突然想五个人一起追一个残血。'),
    ('gta',1,'今天决定过正常生活。这个决定维持了大约四十分钟。'),
    ('gta',2,'洛圣都堵车的时候，骑摩托是不是反而更省心？'),
    ('rdr',1,'天黑前赶回了营地。马比人靠谱，这句话今天仍然成立。'),
    ('rdr',2,'阿比盖尔说今晚别再惹事。我觉得这是个合理要求。'),
    ('witcher',1,'告示牌上写“简单委托”的时候，通常就已经不简单了。'),
    ('witcher',2,'有人把“随便你”理解成真的随便。后果自负。'),
    ('cyberpunk',1,'来生的新委托报酬不错。通常这意味着风险那一栏少写了几个零。'),
    ('cyberpunk',2,'夜之城最有趣的地方，就是每个人都觉得自己的坏主意特别原创。'),
    ('nba',1,'投篮训练结束。最后一组手感不错。'),
    ('nba',2,'比赛结束以后再看一遍录像，有些空间第一遍真的看不出来。'),
    ('threebody',1,'今天没有得出新结论。没关系，有时候问题本身值得多留一会儿。'),
    ('threebody',2,'长期计划最难的部分，是在短期看不到结果时仍然知道方向没有变。'),
    ('marvel',1,'说“只改一点装备”以后，我又重做了一套。严格来说还是一点。'),
    ('marvel',2,'任务结束。团队里有人负责解决问题，也得有人负责提醒大家为什么出发。'),
    ('dc',1,'哥谭今晚比昨天安静。只是“比昨天”。'),
    ('dc',2,'今天终于准时下班。布鲁斯没有。'),
    ('breakingbad',1,'计划里最危险的变量，通常不是设备，而是觉得自己可以临时多做一步的人。'),
    ('breakingbad',2,'我只是说，如果每次都能把话一次说清楚，很多事会简单一点。'),
    ('pirates',1,'今天的航向完全在计划之中。至于计划什么时候定的，不重要。'),
    ('pirates',2,'如果杰克说“相信我”，最好先看看救生艇还在不在。')
), target as (
    select f.*, s.user_id,
           p.id post_id
      from featured f
      join seed_character_user s on s.community_code = f.community_code and s.sort_no = f.sort_no
      join lateral (
          select p0.id
            from space_post p0
           where p0.user_id = s.user_id
           order by p0.created_at
           limit 1
      ) p on true
)
update space_post p
   set content = t.content
  from target t
 where p.id = t.post_id;

