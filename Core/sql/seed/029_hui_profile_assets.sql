-- hui 个人头像统一使用 common/user/用户头像.png。
-- Host 发布时映射为 /api/v1/seed-assets/users/hui-avatar.png。
update sys_user_info i
   set avatar = '/api/v1/seed-assets/users/hui-avatar.png',
       updated_at = now()
 where exists (
       select 1
         from sys_user u
        where u.id = i.user_id
          and (u.account = 'hui' or u.login_name = 'hui')
   );
