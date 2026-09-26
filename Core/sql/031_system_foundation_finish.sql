create table if not exists sys_grid_layout (
    id uuid primary key,
    user_id uuid not null,
    menu_code varchar(64) not null,
    layout_key varchar(64) not null,
    columns jsonb not null,
    updated_at timestamptz not null,
    constraint uk_sys_grid_layout_owner unique (user_id, menu_code, layout_key)
);

create index if not exists ix_sys_grid_layout_user_menu
    on sys_grid_layout (user_id, menu_code);

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38c001',
       'system.operation_log.retention_days',
       '180',
       'system.cleanup',
       '操作日志保留天数',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'system.operation_log.retention_days');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38c002',
       'system.login_log.retention_days',
       '180',
       'system.cleanup',
       '登录日志保留天数',
       false,
       true,
       now()
where not exists (select 1 from sys_config where config_key = 'system.login_log.retention_days');

insert into sys_job (id, code, name, job_class, cron, args, enabled, created_at)
select '4aa251ab-86fb-4d50-9bb7-b4371f38c003',
       'system.cleanup',
       '系统过期数据清理',
       'Hui.Core.System.Maintenance.SystemCleanupJob',
       '0 0 3 * * ?',
       null,
       true,
       now()
where not exists (select 1 from sys_job where code = 'system.cleanup');
