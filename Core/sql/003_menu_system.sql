-- 菜单按客户端系统维护。

alter table sys_menu add column if not exists system_code varchar(32);

update sys_menu
set system_code = 'admin'
where system_code is null or system_code = '';

alter table sys_menu alter column system_code set not null;

alter table sys_menu drop constraint if exists uk_sys_menu_code;
alter table sys_menu add constraint uk_sys_menu_code unique (system_code, code);

create index if not exists ix_sys_menu_system on sys_menu (system_code, sort);
