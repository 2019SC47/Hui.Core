insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38a001',
       'game.steam.base_url',
       'https://api.steampowered.com/',
       'game.steam',
       'Steam Web API 根地址',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'game.steam.base_url');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38a002',
       'game.steam.catalog.max_results',
       '50000',
       'game.steam',
       'Steam 游戏目录单页最大同步数量，范围 1-50000',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'game.steam.catalog.max_results');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38a003',
       'cloud_disk.default_quota_bytes',
       '5368709120',
       'cloud-disk',
       '普通用户网盘容量，单位 Byte',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'cloud_disk.default_quota_bytes');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38a004',
       'cloud_disk.super_member_quota_bytes',
       '107374182400',
       'cloud-disk',
       '超级会员网盘容量，单位 Byte',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'cloud_disk.super_member_quota_bytes');
