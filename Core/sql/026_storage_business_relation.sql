-- 补齐 Storage 业务关联，并登记独立孤儿文件清理任务。

insert into file_relation (id, file_id, biz_type, biz_id, biz_sub_id, display_name, sort, created_by, created_at)
select md5('avatar:' || info.user_id::text || ':' || file.id::text)::uuid,
       file.id,
       'avatar',
       info.user_id,
       null,
       null,
       0,
       file.created_by,
       now()
from sys_user_info info
join file_storage file on file.id = substring(info.avatar from '/api/v1/storage/files/([0-9a-fA-F-]{36})/content')::uuid
where info.avatar is not null
  and not exists (
      select 1 from file_relation relation
      where relation.file_id = file.id and relation.biz_type = 'avatar' and relation.biz_id = info.user_id
  );

insert into file_relation (id, file_id, biz_type, biz_id, biz_sub_id, display_name, sort, created_by, created_at)
select md5('blog-cover:' || post.id::text || ':' || file.id::text)::uuid,
       file.id,
       'blog-cover',
       post.id,
       null,
       null,
       0,
       file.created_by,
       now()
from blog_post post
join file_storage file on file.id = substring(post.cover from '/api/v1/storage/files/([0-9a-fA-F-]{36})/content')::uuid
where post.cover is not null
  and not exists (
      select 1 from file_relation relation
      where relation.file_id = file.id and relation.biz_type = 'blog-cover' and relation.biz_id = post.id
  );

insert into file_relation (id, file_id, biz_type, biz_id, biz_sub_id, display_name, sort, created_by, created_at)
select md5('space-post-image:' || image.post_id::text || ':' || file.id::text)::uuid,
       file.id,
       'space-post-image',
       image.post_id,
       null,
       null,
       image.sort,
       file.created_by,
       now()
from space_post_image image
join file_storage file on file.id = substring(image.url from '/api/v1/storage/files/([0-9a-fA-F-]{36})/content')::uuid
where not exists (
    select 1 from file_relation relation
    where relation.file_id = file.id and relation.biz_type = 'space-post-image' and relation.biz_id = image.post_id
);

insert into sys_job (id, code, name, job_class, cron, args, enabled, created_at)
select '356af9f8-36bc-4ba0-b4a6-74d87002f6e5',
       'storage.orphan.cleanup',
       'Storage 孤儿文件清理',
       'Hui.Core.Storage.Files.StorageOrphanCleanupJob',
       '0 0 * * * ?',
       null,
       true,
       now()
where not exists (select 1 from sys_job where code = 'storage.orphan.cleanup');
