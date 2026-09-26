insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '7ab251ab-86fb-4d50-9bb7-b4371f38a001',
       'cloud_disk.public_base_url',
       null,
       'cloud_disk',
       '网盘公开分享地址根路径，例如 https://files.example.com；未配置时返回相对地址',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'cloud_disk.public_base_url');
