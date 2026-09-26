-- 社区分类 / 社区定义。
-- 现阶段直接复用 forum_board 的树结构，不为 Seed 额外创建 Community 业务表。

with roots(code, name, description, sort_no) as (
    values
    ('ai-tech',  'AI 与技术', 'AI 娘、开发、设计、模型与摸鱼内容。', 10),
    ('anime',    '动漫',      '动画、漫画与角色社区。',             20),
    ('games',    '游戏',      '游戏作品与角色社区。',               30),
    ('sports',   '体育',      '体育赛事、球员与战术讨论。',         40),
    ('sci-fi',   '科幻',      '科幻文学、影视与世界观讨论。',       50),
    ('film-tv',  '影视',      '电影、剧集与角色社区。',             60)
)
insert into forum_board(id, parent_id, code, name, description, sort, enabled, created_at, updated_at)
select md5('aster.seed.forum.root.' || code)::uuid, null, code, name, description, sort_no, true,
       timestamptz '2026-04-01 09:00:00+08', timestamptz '2026-09-26 19:25:00+08'
  from roots
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    sort = excluded.sort,
    enabled = true,
    updated_at = excluded.updated_at;

with boards(community_code, board_code, name, description, sort_no) as (
    values
    ('gintama','anime-gintama','银魂专区','万事屋、真选组、攘夷与歌舞伎町。',10),
    ('naruto','anime-naruto','火影忍者专区','木叶、忍界、任务与忍者讨论。',20),
    ('onepiece','anime-onepiece','海贼王专区','草帽一伙、伟大航路与海贼世界。',30),
    ('league','game-league','英雄联盟','峡谷、英雄、阵容与玩家讨论。',10),
    ('gta','game-gta','GTA','洛圣都、自由城、圣安地列斯与开放世界。',20),
    ('rdr','game-rdr','荒野大镖客','范德林德帮、西部、旅途与故事。',30),
    ('witcher','game-witcher','巫师','猎魔人、大陆、委托与选择。',40),
    ('cyberpunk','game-cyberpunk','赛博朋克2077','夜之城、佣兵、义体与选择。',50),
    ('nba','sports-nba','NBA','球员、球队、比赛、战术与数据。',10),
    ('threebody','sci-fi-threebody','三体','地球文明、三体文明、舰队与宇宙。',10),
    ('marvel','film-marvel','Marvel','复仇者、英雄与漫威影视。',10),
    ('dc','film-dc','DC','正义联盟、哥谭与 DC 影视。',20),
    ('breakingbad','film-breakingbad','绝命毒师','人物、剧情与新墨西哥往事。',30),
    ('pirates','film-pirates','加勒比海盗','黑珍珠号、海盗与加勒比冒险。',40)
)
insert into forum_board(id, parent_id, code, name, description, sort, enabled, created_at, updated_at)
select md5('aster.seed.forum.board.' || b.board_code)::uuid,
       parent.id,
       b.board_code, b.name, b.description, b.sort_no, true,
       timestamptz '2026-04-02 09:00:00+08', timestamptz '2026-09-26 19:25:00+08'
  from boards b
  join seed_community c on c.community_code = b.community_code
  join forum_board parent on parent.code = c.category_code
on conflict (code) do update
set parent_id = excluded.parent_id,
    name = excluded.name,
    description = excluded.description,
    sort = excluded.sort,
    enabled = true,
    updated_at = excluded.updated_at;

-- 把原 AI 板块挂到 AI 与技术分类下。动漫根节点继续作为人物社区分类根。
update forum_board child
   set parent_id = parent.id,
       updated_at = timestamptz '2026-09-26 19:25:00+08'
  from forum_board parent
 where parent.code = 'ai-tech'
   and child.code in ('ai-lounge','dev-arch','front-design','model-talk','game-chill');

-- 每个社区只指定本社区人物为版主。
with manager_seed(board_code, account) as (
    values
    ('anime-gintama','坂田银时'),
    ('anime-naruto','旗木卡卡西'),
    ('anime-onepiece','monkey_d_luffy'),
    ('game-league','yasuo'),
    ('game-gta','michael_de_santa'),
    ('game-rdr','arthur_morgan'),
    ('game-witcher','geralt'),
    ('game-cyberpunk','v_cyberpunk'),
    ('sports-nba','斯蒂芬库里'),
    ('sci-fi-threebody','章北海'),
    ('film-marvel','steve_rogers'),
    ('film-dc','bruce_wayne'),
    ('film-breakingbad','mike_ehrmantraut'),
    ('film-pirates','hector_barbossa')
)
insert into forum_board_manager(board_id, user_id, created_at)
select b.id, c.user_id, timestamptz '2026-04-03 09:00:00+08'
  from manager_seed s
  join forum_board b on b.code = s.board_code
  join seed_character_user c on c.account = s.account and c.board_code = s.board_code
on conflict do nothing;

