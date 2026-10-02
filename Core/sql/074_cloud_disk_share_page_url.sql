insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select md5('aster.config.cloud-disk-share-page-base-url')::uuid,
       'cloud_disk.share_page_base_url',
       null,
       'cloud_disk',
       '网盘分享页面基址，例如 https://www.example.com；未配置时 shareUrl 返回 /disk/share/{token} 相对地址',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'cloud_disk.share_page_base_url');
