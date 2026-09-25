-- Storage 用户端真实上传：增加公开读取标记。

alter table file_storage
    add column if not exists is_public boolean not null default false;

