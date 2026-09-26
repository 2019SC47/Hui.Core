-- 非 AI 社区人物统一名册。
-- 目标：200 个明确人物。旧库已存在的人物继续复用原 account，新人物使用稳定英文 key。
-- 规则：community_code 是 Seed 互动边界。除 owner 外，关注、好友、Forum、Blog、Space、Chat 都不得跨 community_code。

create temp table seed_character_user (
    account varchar(64) primary key,
    user_id uuid not null,
    display_name varchar(100) not null,
    community_code varchar(64) not null,
    board_code varchar(64) not null,
    sort_no integer not null
) on commit drop;

create temp table seed_community (
    community_code varchar(64) primary key,
    category_code varchar(64) not null,
    board_code varchar(64) not null,
    community_name varchar(100) not null,
    sort_no integer not null
) on commit drop;

insert into seed_community(community_code, category_code, board_code, community_name, sort_no)
values
('gintama','anime','anime-gintama','银魂',10),
('naruto','anime','anime-naruto','火影忍者',20),
('onepiece','anime','anime-onepiece','海贼王',30),
('league','games','game-league','英雄联盟',40),
('gta','games','game-gta','GTA',50),
('rdr','games','game-rdr','荒野大镖客',60),
('witcher','games','game-witcher','巫师',70),
('cyberpunk','games','game-cyberpunk','赛博朋克2077',80),
('nba','sports','sports-nba','NBA',90),
('threebody','sci-fi','sci-fi-threebody','三体',100),
('marvel','film-tv','film-marvel','Marvel',110),
('dc','film-tv','film-dc','DC',120),
('breakingbad','film-tv','film-breakingbad','绝命毒师',130),
('pirates','film-tv','film-pirates','加勒比海盗',140);

with roster(account, display_name, community_code, board_code, sort_no) as (
    values
    -- 银魂 30
    ('坂田银时','坂田银时','gintama','anime-gintama',1),
    ('神乐','神乐','gintama','anime-gintama',2),
    ('志村新八','志村新八','gintama','anime-gintama',3),
    ('志村妙','志村妙','gintama','anime-gintama',4),
    ('桂小太郎','桂小太郎','gintama','anime-gintama',5),
    ('坂本辰马','坂本辰马','gintama','anime-gintama',6),
    ('高杉晋助','高杉晋助','gintama','anime-gintama',7),
    ('冲田总悟','冲田总悟','gintama','anime-gintama',8),
    ('神威','神威','gintama','anime-gintama',9),
    ('长谷川泰三','长谷川泰三','gintama','anime-gintama',10),
    ('土方十四郎','土方十四郎','gintama','anime-gintama',11),
    ('今井信女','今井信女','gintama','anime-gintama',12),
    ('佐佐木异三郎','佐佐木异三郎','gintama','anime-gintama',13),
    ('kondo_isao','近藤勋','gintama','anime-gintama',14),
    ('yamazaki_sagaru','山崎退','gintama','anime-gintama',15),
    ('tsukuyo','月咏','gintama','anime-gintama',16),
    ('yagyu_kyubei','柳生九兵卫','gintama','anime-gintama',17),
    ('mutsu','陆奥','gintama','anime-gintama',18),
    ('elizabeth_gin','伊丽莎白','gintama','anime-gintama',19),
    ('sadaharu','定春','gintama','anime-gintama',20),
    ('otose','登势','gintama','anime-gintama',21),
    ('catherine_gin','凯瑟琳','gintama','anime-gintama',22),
    ('matsudaira_kataguriko','松平片栗虎','gintama','anime-gintama',23),
    ('hattori_zenzo','服部全藏','gintama','anime-gintama',24),
    ('sarutobi_ayame','猿飞菖蒲','gintama','anime-gintama',25),
    ('tokugawa_shigeshige','德川茂茂','gintama','anime-gintama',26),
    ('umibozu','星海坊主','gintama','anime-gintama',27),
    ('yoshida_shoyo','吉田松阳','gintama','anime-gintama',28),
    ('oboro','朧','gintama','anime-gintama',29),
    ('kawakami_bansai','河上万齐','gintama','anime-gintama',30),

    -- 火影 35
    ('宇智波佐助','宇智波佐助','naruto','anime-naruto',1),
    ('漩涡鸣人','漩涡鸣人','naruto','anime-naruto',2),
    ('旗木卡卡西','旗木卡卡西','naruto','anime-naruto',3),
    ('宇智波鼬','宇智波鼬','naruto','anime-naruto',4),
    ('奈良鹿丸','奈良鹿丸','naruto','anime-naruto',5),
    ('自来也','自来也','naruto','anime-naruto',6),
    ('大蛇丸','大蛇丸','naruto','anime-naruto',7),
    ('纲手','纲手','naruto','anime-naruto',8),
    ('uchiha_madara','宇智波斑','naruto','anime-naruto',9),
    ('uchiha_obito','宇智波带土','naruto','anime-naruto',10),
    ('namikaze_minato','波风水门','naruto','anime-naruto',11),
    ('hyuga_hinata','日向雏田','naruto','anime-naruto',12),
    ('gaara','我爱罗','naruto','anime-naruto',13),
    ('nagato','长门','naruto','anime-naruto',14),
    ('deidara','迪达拉','naruto','anime-naruto',15),
    ('sasori','赤砂之蝎','naruto','anime-naruto',16),
    ('hidan','飞段','naruto','anime-naruto',17),
    ('kakuzu','角都','naruto','anime-naruto',18),
    ('hoshigaki_kisame','干柿鬼鲛','naruto','anime-naruto',19),
    ('konan','小南','naruto','anime-naruto',20),
    ('haruno_sakura','春野樱','naruto','anime-naruto',21),
    ('yamanaka_ino','山中井野','naruto','anime-naruto',22),
    ('akimichi_choji','秋道丁次','naruto','anime-naruto',23),
    ('inuzuka_kiba','犬冢牙','naruto','anime-naruto',24),
    ('aburame_shino','油女志乃','naruto','anime-naruto',25),
    ('hyuga_neji','日向宁次','naruto','anime-naruto',26),
    ('rock_lee','李洛克','naruto','anime-naruto',27),
    ('might_guy','迈特凯','naruto','anime-naruto',28),
    ('senju_hashirama','千手柱间','naruto','anime-naruto',29),
    ('senju_tobirama','千手扉间','naruto','anime-naruto',30),
    ('sarutobi_hiruzen','猿飞日斩','naruto','anime-naruto',31),
    ('killer_b','奇拉比','naruto','anime-naruto',32),
    ('fourth_raikage','四代雷影','naruto','anime-naruto',33),
    ('terumi_mei','照美冥','naruto','anime-naruto',34),
    ('onoki','大野木','naruto','anime-naruto',35),

    -- 海贼王 15
    ('monkey_d_luffy','蒙奇·D·路飞','onepiece','anime-onepiece',1),
    ('roronoa_zoro','罗罗诺亚·索隆','onepiece','anime-onepiece',2),
    ('nami','娜美','onepiece','anime-onepiece',3),
    ('usopp','乌索普','onepiece','anime-onepiece',4),
    ('sanji','山治','onepiece','anime-onepiece',5),
    ('tony_tony_chopper','托尼托尼·乔巴','onepiece','anime-onepiece',6),
    ('nico_robin','妮可·罗宾','onepiece','anime-onepiece',7),
    ('franky','弗兰奇','onepiece','anime-onepiece',8),
    ('brook','布鲁克','onepiece','anime-onepiece',9),
    ('jinbe','甚平','onepiece','anime-onepiece',10),
    ('shanks','香克斯','onepiece','anime-onepiece',11),
    ('trafalgar_law','特拉法尔加·罗','onepiece','anime-onepiece',12),
    ('portgas_d_ace','波特卡斯·D·艾斯','onepiece','anime-onepiece',13),
    ('sabo','萨博','onepiece','anime-onepiece',14),
    ('marshall_d_teach','马歇尔·D·蒂奇','onepiece','anime-onepiece',15),

    -- 英雄联盟 15
    ('yasuo','亚索','league','game-league',1),
    ('ahri','阿狸','league','game-league',2),
    ('jinx','金克丝','league','game-league',3),
    ('ekko','艾克','league','game-league',4),
    ('garen','盖伦','league','game-league',5),
    ('lux','拉克丝','league','game-league',6),
    ('ezreal','伊泽瑞尔','league','game-league',7),
    ('katarina','卡特琳娜','league','game-league',8),
    ('zed','劫','league','game-league',9),
    ('lee_sin','李青','league','game-league',10),
    ('vayne','薇恩','league','game-league',11),
    ('jhin','烬','league','game-league',12),
    ('kayn','凯隐','league','game-league',13),
    ('sett','瑟提','league','game-league',14),
    ('aatrox','亚托克斯','league','game-league',15),

    -- GTA 10
    ('michael_de_santa','麦克·迪圣塔','gta','game-gta',1),
    ('franklin_clinton','富兰克林·克林顿','gta','game-gta',2),
    ('trevor_philips','崔佛·菲利普','gta','game-gta',3),
    ('lester_crest','莱斯特·克雷斯特','gta','game-gta',4),
    ('lamar_davis','拉玛·戴维斯','gta','game-gta',5),
    ('niko_bellic','尼克·贝里克','gta','game-gta',6),
    ('roman_bellic','罗曼·贝里克','gta','game-gta',7),
    ('carl_johnson','卡尔·约翰逊','gta','game-gta',8),
    ('big_smoke','大烟哥','gta','game-gta',9),
    ('tommy_vercetti','汤米·维赛迪','gta','game-gta',10),

    -- 荒野大镖客 10
    ('arthur_morgan','亚瑟·摩根','rdr','game-rdr',1),
    ('john_marston','约翰·马斯顿','rdr','game-rdr',2),
    ('dutch_van_der_linde','达奇·范德林德','rdr','game-rdr',3),
    ('hosea_matthews','何西阿·马修斯','rdr','game-rdr',4),
    ('sadie_adler','莎迪·阿德勒','rdr','game-rdr',5),
    ('charles_smith','查尔斯·史密斯','rdr','game-rdr',6),
    ('micah_bell','迈卡·贝尔','rdr','game-rdr',7),
    ('abigail_roberts','阿比盖尔·罗伯茨','rdr','game-rdr',8),
    ('jack_marston','杰克·马斯顿','rdr','game-rdr',9),
    ('javier_escuella','哈维尔·埃斯奎拉','rdr','game-rdr',10),

    -- 巫师 5
    ('geralt','杰洛特','witcher','game-witcher',1),
    ('yennefer','叶奈法','witcher','game-witcher',2),
    ('ciri','希里','witcher','game-witcher',3),
    ('triss','特莉丝','witcher','game-witcher',4),
    ('dandelion','丹德里恩','witcher','game-witcher',5),

    -- 赛博朋克 5
    ('v_cyberpunk','V','cyberpunk','game-cyberpunk',1),
    ('johnny_silverhand','强尼·银手','cyberpunk','game-cyberpunk',2),
    ('judy_alvarez','朱迪·阿尔瓦雷兹','cyberpunk','game-cyberpunk',3),
    ('panam_palmer','帕南·帕尔默','cyberpunk','game-cyberpunk',4),
    ('jackie_welles','杰克·威尔斯','cyberpunk','game-cyberpunk',5),

    -- NBA 30
    ('斯蒂芬库里','斯蒂芬·库里','nba','sports-nba',1),
    ('KD7','凯文·杜兰特','nba','sports-nba',2),
    ('克莱汤普森','克莱·汤普森','nba','sports-nba',3),
    ('乔丹普尔','乔丹·普尔','nba','sports-nba',4),
    ('伊戈达拉','安德烈·伊戈达拉','nba','sports-nba',5),
    ('追梦格林','德雷蒙德·格林','nba','sports-nba',6),
    ('lebron_james','勒布朗·詹姆斯','nba','sports-nba',7),
    ('luka_doncic','卢卡·东契奇','nba','sports-nba',8),
    ('nikola_jokic','尼古拉·约基奇','nba','sports-nba',9),
    ('giannis_antetokounmpo','扬尼斯·阿德托昆博','nba','sports-nba',10),
    ('jayson_tatum','杰森·塔图姆','nba','sports-nba',11),
    ('jaylen_brown','杰伦·布朗','nba','sports-nba',12),
    ('kawhi_leonard','科怀·伦纳德','nba','sports-nba',13),
    ('paul_george','保罗·乔治','nba','sports-nba',14),
    ('james_harden','詹姆斯·哈登','nba','sports-nba',15),
    ('joel_embiid','乔尔·恩比德','nba','sports-nba',16),
    ('ja_morant','贾·莫兰特','nba','sports-nba',17),
    ('jimmy_butler','吉米·巴特勒','nba','sports-nba',18),
    ('damian_lillard','达米安·利拉德','nba','sports-nba',19),
    ('anthony_davis','安东尼·戴维斯','nba','sports-nba',20),
    ('kyrie_irving','凯里·欧文','nba','sports-nba',21),
    ('devin_booker','德文·布克','nba','sports-nba',22),
    ('chris_paul','克里斯·保罗','nba','sports-nba',23),
    ('russell_westbrook','拉塞尔·威斯布鲁克','nba','sports-nba',24),
    ('shai_gilgeous_alexander','谢伊·吉尔杰斯-亚历山大','nba','sports-nba',25),
    ('anthony_edwards','安东尼·爱德华兹','nba','sports-nba',26),
    ('victor_wembanyama','维克托·文班亚马','nba','sports-nba',27),
    ('trae_young','特雷·杨','nba','sports-nba',28),
    ('zion_williamson','锡安·威廉森','nba','sports-nba',29),
    ('donovan_mitchell','多诺万·米切尔','nba','sports-nba',30),

    -- 三体 15
    ('罗辑','罗辑','threebody','sci-fi-threebody',1),
    ('章北海','章北海','threebody','sci-fi-threebody',2),
    ('ye_wenjie','叶文洁','threebody','sci-fi-threebody',3),
    ('wang_miao','汪淼','threebody','sci-fi-threebody',4),
    ('shi_qiang','史强','threebody','sci-fi-threebody',5),
    ('cheng_xin','程心','threebody','sci-fi-threebody',6),
    ('yun_tianming','云天明','threebody','sci-fi-threebody',7),
    ('thomas_wade','托马斯·维德','threebody','sci-fi-threebody',8),
    ('ding_yi','丁仪','threebody','sci-fi-threebody',9),
    ('yang_dong','杨冬','threebody','sci-fi-threebody',10),
    ('chang_weisi','常伟思','threebody','sci-fi-threebody',11),
    ('dongfang_yanxu','东方延绪','threebody','sci-fi-threebody',12),
    ('chu_yan','褚岩','threebody','sci-fi-threebody',13),
    ('ai_aa','艾AA','threebody','sci-fi-threebody',14),
    ('zhuang_yan','庄颜','threebody','sci-fi-threebody',15),

    -- Marvel 12
    ('tony_stark','托尼·斯塔克','marvel','film-marvel',1),
    ('steve_rogers','史蒂夫·罗杰斯','marvel','film-marvel',2),
    ('thor_odinson','索尔·奥丁森','marvel','film-marvel',3),
    ('bruce_banner','布鲁斯·班纳','marvel','film-marvel',4),
    ('natasha_romanoff','娜塔莎·罗曼诺夫','marvel','film-marvel',5),
    ('clint_barton','克林特·巴顿','marvel','film-marvel',6),
    ('peter_parker','彼得·帕克','marvel','film-marvel',7),
    ('stephen_strange','史蒂芬·斯特兰奇','marvel','film-marvel',8),
    ('wanda_maximoff','旺达·马克西莫夫','marvel','film-marvel',9),
    ('loki_laufeyson','洛基','marvel','film-marvel',10),
    ('tchalla','特查拉','marvel','film-marvel',11),
    ('carol_danvers','卡罗尔·丹弗斯','marvel','film-marvel',12),

    -- DC 8
    ('bruce_wayne','布鲁斯·韦恩','dc','film-dc',1),
    ('clark_kent','克拉克·肯特','dc','film-dc',2),
    ('diana_prince','戴安娜·普林斯','dc','film-dc',3),
    ('barry_allen','巴里·艾伦','dc','film-dc',4),
    ('arthur_curry','亚瑟·库瑞','dc','film-dc',5),
    ('hal_jordan','哈尔·乔丹','dc','film-dc',6),
    ('harley_quinn','哈莉·奎茵','dc','film-dc',7),
    ('joker_dc','小丑','dc','film-dc',8),

    -- 绝命毒师 5
    ('walter_white','沃尔特·怀特','breakingbad','film-breakingbad',1),
    ('jesse_pinkman','杰西·平克曼','breakingbad','film-breakingbad',2),
    ('saul_goodman','索尔·古德曼','breakingbad','film-breakingbad',3),
    ('mike_ehrmantraut','迈克·埃尔曼特劳特','breakingbad','film-breakingbad',4),
    ('gus_fring','古斯·弗林','breakingbad','film-breakingbad',5),

    -- 加勒比海盗 5
    ('jack_sparrow','杰克·斯派洛','pirates','film-pirates',1),
    ('will_turner','威尔·特纳','pirates','film-pirates',2),
    ('elizabeth_swann','伊丽莎白·斯旺','pirates','film-pirates',3),
    ('hector_barbossa','赫克托·巴博萨','pirates','film-pirates',4),
    ('davy_jones','戴维·琼斯','pirates','film-pirates',5)
), upsert_user as (
    insert into sys_user(id, account, login_name, password_hash, state, remark, created_at, updated_at)
    select md5('aster.seed.character.user.' || r.account)::uuid,
           r.account,
           r.account,
           '!',
           1,
           'PEMS 社区人物种子 / ' || r.community_code,
           timestamptz '2026-04-01 12:00:00+08' + (r.sort_no % 30) * interval '1 day',
           timestamptz '2026-09-26 19:20:00+08'
      from roster r
    on conflict (account) do update
    set state = 1,
        remark = excluded.remark,
        updated_at = excluded.updated_at
    returning id, account
)
insert into seed_character_user(account, user_id, display_name, community_code, board_code, sort_no)
select r.account, u.id, r.display_name, r.community_code, r.board_code, r.sort_no
  from roster r
  join upsert_user u on u.account = r.account;

insert into sys_user_info(user_id, name, nickname, name_en, bio, language, created_at, updated_at)
select c.user_id,
       c.display_name,
       c.display_name,
       case when c.account ~ '^[A-Za-z0-9_]+$' then c.account else null end,
       c.display_name || '。' || sc.community_name || '社区人物。',
       'zh-CN',
       timestamptz '2026-04-01 12:00:00+08' + (c.sort_no % 30) * interval '1 day',
       timestamptz '2026-09-26 19:20:00+08'
  from seed_character_user c
  join seed_community sc on sc.community_code = c.community_code
on conflict (user_id) do update
set name = excluded.name,
    nickname = excluded.nickname,
    name_en = coalesce(sys_user_info.name_en, excluded.name_en),
    bio = case
        when sys_user_info.bio is null or sys_user_info.bio like '旧库%角色。' or sys_user_info.bio like '%社区人物。'
            then excluded.bio
        else sys_user_info.bio
    end,
    language = excluded.language,
    updated_at = excluded.updated_at;

insert into member_profile(user_id, level, experience, growth_level, created_at, updated_at)
select c.user_id,
       case
           when c.sort_no % 17 = 0 then 'super'
           else 'normal'
       end,
       120 + (abs(hashtext(c.account)) % 4200),
       1 + (abs(hashtext(c.account || '.growth')) % 6),
       timestamptz '2026-04-01 12:00:00+08',
       timestamptz '2026-09-26 19:20:00+08'
  from seed_character_user c
on conflict (user_id) do update
set level = excluded.level,
    experience = greatest(member_profile.experience, excluded.experience),
    growth_level = greatest(member_profile.growth_level, excluded.growth_level),
    updated_at = excluded.updated_at;

insert into member_account(user_id, balance, points, created_at, updated_at)
select c.user_id,
       0,
       50 + (abs(hashtext(c.account || '.points')) % 1600),
       timestamptz '2026-04-01 12:00:00+08',
       timestamptz '2026-09-26 19:20:00+08'
  from seed_character_user c
on conflict (user_id) do update
set points = greatest(member_account.points, excluded.points),
    updated_at = excluded.updated_at;

do $$
declare
    v_count integer;
begin
    select count(*) into v_count from seed_character_user;
    if v_count <> 200 then
        raise exception 'Character seed expected 200 users, actual %.', v_count;
    end if;
end $$;

