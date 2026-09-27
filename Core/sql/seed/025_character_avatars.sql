-- 200 个非 AI 社区人物头像。
-- 图片由社区角色头像资产任务统一落盘；当前 197 人有图，三体 3 人按“宁缺勿错”暂不配置头像。
-- 文件名与 007_characters.sql 的 account 保持一致，因此不再维护第二份 197 行映射表。

with character_user as (
    select u.id as user_id,
           u.account,
           substring(u.remark from length('PEMS 社区人物种子 / ') + 1) as community_code
      from sys_user u
     where u.remark like 'PEMS 社区人物种子 / %'
), avatar_user as (
    select c.user_id,
           '/api/v1/seed-assets/characters/' || c.community_code || '/' || c.account || '.webp' as avatar
      from character_user c
     where c.account not in ('yun_tianming', 'chu_yan', 'ai_aa')
)
update sys_user_info i
   set avatar = a.avatar,
       updated_at = timestamptz '2026-09-27 03:10:00+08'
  from avatar_user a
 where i.user_id = a.user_id;

do $$
declare
    v_character_count integer;
    v_avatar_count integer;
begin
    select count(*)
      into v_character_count
      from sys_user
     where remark like 'PEMS 社区人物种子 / %';

    if v_character_count <> 200 then
        raise exception 'Character avatar seed expected 200 character users, actual %.', v_character_count;
    end if;

    select count(*)
      into v_avatar_count
      from sys_user u
      join sys_user_info i on i.user_id = u.id
     where u.remark like 'PEMS 社区人物种子 / %'
       and u.account not in ('yun_tianming', 'chu_yan', 'ai_aa')
       and i.avatar = '/api/v1/seed-assets/characters/'
           || substring(u.remark from length('PEMS 社区人物种子 / ') + 1)
           || '/' || u.account || '.webp';

    if v_avatar_count <> 197 then
        raise exception 'Character avatar seed expected 197 mapped avatars, actual %.', v_avatar_count;
    end if;
end $$;

