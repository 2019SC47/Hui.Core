-- 第二轮聊天内容丰富化。
-- 不增加会话数量，只覆盖一批核心人物私聊的前 6 条消息。

with feature(account_a, account_b, l1, l2, l3, l4, l5, l6) as (
    values
    ('坂田银时','神乐',
     '冰箱里的草莓牛奶是不是你拿的？','不是我阿鲁，我只拿了昨天那瓶。','昨天那瓶也是我的吧。','证据呢阿鲁？没有证据不要乱说。','新八说他看见了。','眼镜说的话不能当证据阿鲁。'),
    ('宇智波佐助','漩涡鸣人',
     '训练场，下午。','又突然叫我过去干嘛？','你不是说上次不算。','本来就不算！再来一次。','别迟到。','这句话应该我对卡卡西老师说。'),
    ('monkey_d_luffy','roronoa_zoro',
     '索隆！今天去岛上看看吧！','先说清楚往哪边走。','前面！','哪个前面？','就是船头那边的前面！','……我自己看地图。'),
    ('yasuo','ahri',
     '刚才那波你是不是又想一个人进场？','风起来了，总要有人先动。','然后我们四个人看你灰屏。','下一波不会。','你上次也这么说。','风不会记得上一次。'),
    ('michael_de_santa','franklin_clinton',
     '莱斯特又发消息了。','我就知道今天安静不了。','他说这次真的很简单。','他每次这么说我都更担心。','先过去听完。','行，但我不开你的车。'),
    ('arthur_morgan','john_marston',
     '你今晚还回营地吗？','晚点。阿比盖尔那边还有点事。','别拖太晚，路上不太平。','知道了。你什么时候开始这么爱提醒人了？','大概是看你惹麻烦看多了。','那确实不少。'),
    ('geralt','yennefer',
     '那份委托我看过了。','然后？','委托人漏了不少细节。','真意外。人类从来不会隐瞒重要信息。','我晚点去现场。','别把“晚点”拖成明天。'),
    ('v_cyberpunk','johnny_silverhand',
     '来生那边有个新活。','报酬够你买新的义体吗？','够，但委托写得太干净了。','那就是脏活。夜之城基础常识。','你难得说了句有用的。','记下来，今天是历史性时刻。'),
    ('斯蒂芬库里','KD7',
     '刚看完第四节回放。','那两个回合你又想聊？','第二个回合弱侧变化挺有意思。','我知道你会盯那个。','下一场再试试类似站位？','到场上再看。'),
    ('罗辑','章北海',
     '你还是觉得这个计划要再等？','不是等，是把时间尺度放长。','短期窗口可能会错过。','但方向错了，抓住窗口也没有意义。','我再想想。','不用急着回答。'),
    ('tony_stark','steve_rogers',
     '明天的任务我把装备方案改了。','你所谓的“改了”通常意味着全部重做。','这次只改了百分之六十。','托尼。','好吧，七十。','把最终版本发群里。'),
    ('bruce_wayne','clark_kent',
     '哥谭今晚有三处异常。','需要支援吗？','暂时不用，我先确认是不是同一条线。','别一个人扛到最后才开口。','我会判断。','这句话没有让我更放心。'),
    ('walter_white','jesse_pinkman',
     '你有没有按我说的步骤做？','我做了，至少大部分都做了。','“大部分”不是一个可以接受的答案。','那你下次自己来。','如果我能自己来，我就不会问你。','对，这就是问题。'),
    ('jack_sparrow','will_turner',
     '威尔，我有一个非常可靠的计划。','你上次也是这么说的。','而且上次我们成功了。','船差点沉了。','重点是“差点”。','这不是一个值得强调的重点。')
), sessions as (
    select f.*,
           s.id session_id
      from feature f
      join sys_user ua on ua.account = f.account_a
      join sys_user ub on ub.account = f.account_b
      join chat_session_member ma on ma.user_id = ua.id
      join chat_session_member mb on mb.user_id = ub.id and mb.session_id = ma.session_id
      join chat_session s on s.id = ma.session_id and s.type = 'private' and s.private_key like 'seed:%'
), ranked as (
    select m.id,
           s.*,
           row_number() over(partition by m.session_id order by m.created_at, m.id) rn
      from sessions s
      join chat_message m on m.session_id = s.session_id
)
update chat_message m
   set content = case r.rn
       when 1 then r.l1 when 2 then r.l2 when 3 then r.l3
       when 4 then r.l4 when 5 then r.l5 when 6 then r.l6
       else m.content end
  from ranked r
 where m.id = r.id
   and r.rn <= 6;

