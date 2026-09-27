create table if not exists school_account_binding (
    id uuid primary key,
    school_id uuid not null,
    user_id uuid not null,
    subject_type varchar(16) not null,
    subject_id uuid not null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_account_binding_user unique (school_id, user_id, subject_type),
    constraint uk_school_account_binding_subject unique (subject_type, subject_id)
);
create index if not exists ix_school_account_binding_user
    on school_account_binding (user_id, subject_type, enabled);

with menu_data(system_code, parent_code, code, name, route, component, icon, sort, permission_code) as (
    values
        ('admin', 'school.people', 'school.people.binding', '账号绑定', 'school/people/binding', 'school/people/AccountBinding', 'iconfont icon-lianjiehebing', 30, 'school.people.binding'),
        ('extjs', 'school.people', 'school.people.binding', '账号绑定', 'school/people/binding', 'school/people/AccountBinding', 'iconfont icon-lianjiehebing', 30, 'school.people.binding')
), resolved as (
    select d.*,
           md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid as parent_id
    from menu_data d
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code, name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, system_code, 'school', code, permission_code, name, route, component, icon, sort, true, true, now()
from resolved
on conflict (system_code, code) do update
set parent_id = excluded.parent_id,
    business_system_code = excluded.business_system_code,
    permission_code = excluded.permission_code,
    name = excluded.name,
    route = excluded.route,
    component = excluded.component,
    icon = excluded.icon,
    sort = excluded.sort,
    visible = excluded.visible,
    enabled = excluded.enabled,
    updated_at = now();

