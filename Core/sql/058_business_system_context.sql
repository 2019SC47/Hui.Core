create table if not exists sys_business_system (
    id uuid primary key,
    code varchar(32) not null,
    name varchar(100) not null,
    icon varchar(100) null,
    description varchar(500) null,
    home_menu_code varchar(128) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_sys_business_system_code unique (code)
);

-- icon 只能使用 common/iconfont/iconfont.css 中真实存在的 class（docs/UI设计规范.md「统一图标源」）；
-- 业务系统图标为跨客户端共用字段，各端共享同一份 iconfont，不使用客户端专属图标名。
insert into sys_business_system(id, code, name, icon, description, home_menu_code, sort, enabled, created_at)
values
    (md5('aster.business-system.platform')::uuid, 'platform', '平台管理', 'iconfont icon-fenzhi', '账号、组织、权限、配置与平台治理。', 'platform.home', 10, true, now()),
    (md5('aster.business-system.community')::uuid, 'community', '社区运营', 'iconfont icon-xianliaoshequ', '内容、社交、媒体、游戏与会员运营。', 'community.home', 20, true, now()),
    (md5('aster.business-system.mall')::uuid, 'mall', '会员购', 'iconfont icon-shangcheng', '商品、订单、预售、履约与售后。', 'mall.home', 30, true, now()),
    (md5('aster.business-system.oa')::uuid, 'oa', 'OA办公', 'iconfont icon-youjian', '公告、日程、会议与办公审批。', 'oa.home', 40, true, now()),
    (md5('aster.business-system.erp')::uuid, 'erp', 'ERP', 'iconfont icon-zu', '企业资源、采购、库存、销售、合同与预算。', 'erp.home', 50, true, now()),
    (md5('aster.business-system.mes')::uuid, 'mes', 'MES', 'iconfont icon-renwu', '制造执行、工单、设备、质量与生产现场。', 'mes.home', 60, true, now()),
    (md5('aster.business-system.school')::uuid, 'school', '学校管理', 'iconfont icon-shizhong', '教务、教师、学生、排课、考试与成绩。', 'school.home', 70, true, now())
on conflict (code) do update
set name = excluded.name,
    icon = excluded.icon,
    description = excluded.description,
    home_menu_code = excluded.home_menu_code,
    sort = excluded.sort,
    enabled = excluded.enabled,
    updated_at = now();

alter table sys_menu
    add column if not exists business_system_code varchar(32),
    add column if not exists permission_code varchar(128);

update sys_menu
set business_system_code = case
    when code = 'mall' or code like 'mall.%' then 'mall'
    when code = 'oa' or code like 'oa.%' then 'oa'
    when code = 'erp' or code like 'erp.%' then 'erp'
    when code = 'mes' or code like 'mes.%' then 'mes'
    when code = 'school' or code like 'school.%' then 'school'
    when code = 'content' or code like 'content.%'
      or code = 'video' or code like 'video.%'
      or code = 'podcast' or code like 'podcast.%'
      or code = 'social' or code like 'social.%'
      or code = 'community' or code like 'community.%'
      or code = 'member' or code like 'member.%'
      or code = 'game' or code like 'game.%'
      then 'community'
    else 'platform'
end
where business_system_code is null or business_system_code = '';

update sys_menu
set permission_code = code
where permission_code is null or permission_code = '';

alter table sys_menu
    alter column business_system_code set not null;

create index if not exists ix_sys_menu_client_business
    on sys_menu(system_code, business_system_code, sort);

alter table sys_grid_layout
    add column if not exists system_code varchar(32),
    add column if not exists business_system_code varchar(32);

with menu_scope as (
    select distinct on (code) code, system_code, business_system_code
    from sys_menu
    order by code, case system_code when 'extjs' then 0 when 'admin' then 1 else 2 end, id
)
update sys_grid_layout layout
set system_code = scope.system_code,
    business_system_code = scope.business_system_code
from menu_scope scope
where scope.code = layout.menu_code
  and (layout.system_code is null or layout.business_system_code is null);

update sys_grid_layout
set system_code = coalesce(nullif(system_code, ''), 'extjs'),
    business_system_code = coalesce(nullif(business_system_code, ''), 'platform');

alter table sys_grid_layout
    alter column system_code set not null,
    alter column business_system_code set not null;

drop index if exists ix_sys_grid_layout_menu;
drop index if exists ux_sys_grid_layout_user_name;
drop index if exists ux_sys_grid_layout_public_name;
drop index if exists ux_sys_grid_layout_public_default;

create index ix_sys_grid_layout_scope
    on sys_grid_layout(system_code, business_system_code, menu_code, grid_key, scene_key);

create unique index ux_sys_grid_layout_user_name
    on sys_grid_layout(user_id, system_code, business_system_code, menu_code, grid_key, scene_key, layout_name)
    where scope_type = 'U';

create unique index ux_sys_grid_layout_public_name
    on sys_grid_layout(system_code, business_system_code, menu_code, grid_key, scene_key, layout_name)
    where scope_type = 'P';

create unique index ux_sys_grid_layout_public_default
    on sys_grid_layout(system_code, business_system_code, menu_code, grid_key, scene_key)
    where scope_type = 'P' and is_public_default;

alter table sys_grid_layout_preferred
    add column if not exists system_code varchar(32),
    add column if not exists business_system_code varchar(32);

update sys_grid_layout_preferred preferred
set system_code = layout.system_code,
    business_system_code = layout.business_system_code
from sys_grid_layout layout
where layout.id = preferred.layout_id
  and (preferred.system_code is null or preferred.business_system_code is null);

update sys_grid_layout_preferred
set system_code = coalesce(nullif(system_code, ''), 'extjs'),
    business_system_code = coalesce(nullif(business_system_code, ''), 'platform');

alter table sys_grid_layout_preferred
    alter column system_code set not null,
    alter column business_system_code set not null,
    drop constraint if exists sys_grid_layout_preferred_pkey,
    add primary key(user_id, system_code, business_system_code, menu_code, grid_key, scene_key);

alter table sys_grid_column_perm
    add column if not exists system_code varchar(32),
    add column if not exists business_system_code varchar(32);

with menu_scope as (
    select distinct on (code) code, system_code, business_system_code
    from sys_menu
    order by code, case system_code when 'extjs' then 0 when 'admin' then 1 else 2 end, id
)
update sys_grid_column_perm perm
set system_code = scope.system_code,
    business_system_code = scope.business_system_code
from menu_scope scope
where scope.code = perm.menu_code
  and (perm.system_code is null or perm.business_system_code is null);

update sys_grid_column_perm
set system_code = coalesce(nullif(system_code, ''), 'extjs'),
    business_system_code = coalesce(nullif(business_system_code, ''), 'platform');

alter table sys_grid_column_perm
    alter column system_code set not null,
    alter column business_system_code set not null,
    drop constraint if exists uk_sys_grid_column_perm;

alter table sys_grid_column_perm
    add constraint uk_sys_grid_column_perm
    unique(system_code, business_system_code, menu_code, grid_key, scene_key, role_key, column_id);

drop index if exists ix_sys_grid_column_perm_scope;
create index ix_sys_grid_column_perm_scope
    on sys_grid_column_perm(system_code, business_system_code, menu_code, grid_key, scene_key);

