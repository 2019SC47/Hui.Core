create table if not exists sys_seed_migration (
    script_name varchar(255) primary key,
    applied_at timestamptz not null
);

-- 兼容已经完成当前整套 Seed 的本地数据库。
-- 当前 Seed 是单事务执行；只要固定 GPT Seed 账号存在，就说明这一批脚本已经整体提交成功。
insert into sys_seed_migration(script_name, applied_at)
select seed.script_name, now()
  from (values
      ('001_ai_users_social.sql'),
      ('002_ai_community_content.sql'),
      ('003_ai_chat_podcast.sql'),
      ('004_ai_recommend.sql'),
      ('005_legacy_characters.sql'),
      ('006_admin_roles_permissions.sql'),
      ('007_characters.sql'),
      ('008_community_definition.sql'),
      ('009_forum_large_seed.sql'),
      ('010_blog_large_seed.sql'),
      ('011_space_large_seed.sql'),
      ('012_social_relation_seed.sql'),
      ('013_chat_large_seed.sql'),
      ('014_member_activity_seed.sql'),
      ('015_recommend_activity_seed.sql'),
      ('017_content_second_round.sql'),
      ('018_chat_content_second_round.sql'),
      ('019_space_content_second_round.sql'),
      ('020_behavior_third_round.sql'),
      ('099_seed_statistics.sql')
  ) seed(script_name)
 where exists (
     select 1
       from sys_user u
      where u.id = md5('aster.seed.user.gpt')::uuid
        and u.account = 'gpt'
 )
on conflict (script_name) do nothing;
