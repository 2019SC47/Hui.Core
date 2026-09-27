-- Seed 静态资源统一走 Core 的 API 路径。
-- 不写死 localhost / 正式域名，客户端按自己的 Core Host 补全相对地址。

update sys_user_info
   set avatar = replace(avatar, '/seed-assets/', '/api/v1/seed-assets/'),
       updated_at = now()
 where avatar like '/seed-assets/%';

update space_post_image
   set url = replace(url, '/seed-assets/', '/api/v1/seed-assets/')
 where url like '/seed-assets/%';

update chat_session
   set avatar = replace(avatar, '/seed-assets/', '/api/v1/seed-assets/'),
       updated_at = now()
 where avatar like '/seed-assets/%';

update podcast_info
   set cover = replace(cover, '/seed-assets/', '/api/v1/seed-assets/'),
       updated_at = now()
 where cover like '/seed-assets/%';

do $$
begin
    if exists (select 1 from sys_user_info where avatar like '/seed-assets/%')
       or exists (select 1 from space_post_image where url like '/seed-assets/%')
       or exists (select 1 from chat_session where avatar like '/seed-assets/%')
       or exists (select 1 from podcast_info where cover like '/seed-assets/%') then
        raise exception 'Seed asset path migration still contains legacy /seed-assets paths.';
    end if;
end $$;
