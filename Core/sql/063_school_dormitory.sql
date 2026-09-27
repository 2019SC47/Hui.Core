create table if not exists school_dormitory_building (
    id uuid primary key,
    school_id uuid not null,
    campus_id uuid not null,
    code varchar(40) not null,
    name varchar(150) not null,
    gender_limit varchar(16) not null default 'MIXED',
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_dormitory_building_code unique (school_id, code)
);
create index if not exists ix_school_dormitory_building_scope
    on school_dormitory_building (school_id, campus_id, enabled);

create table if not exists school_dormitory_room (
    id uuid primary key,
    school_id uuid not null,
    building_id uuid not null,
    room_no varchar(40) not null,
    name varchar(150) not null,
    floor integer not null default 1,
    gender_limit varchar(16) not null default 'MIXED',
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_dormitory_room unique (building_id, room_no)
);
create index if not exists ix_school_dormitory_room_scope
    on school_dormitory_room (school_id, building_id, floor, enabled);

create table if not exists school_dormitory_bed (
    id uuid primary key,
    school_id uuid not null,
    room_id uuid not null,
    bed_no varchar(30) not null,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_school_dormitory_bed unique (room_id, bed_no)
);
create index if not exists ix_school_dormitory_bed_scope
    on school_dormitory_bed (school_id, room_id, enabled);

create table if not exists school_dormitory_assignment (
    id uuid primary key,
    school_id uuid not null,
    student_id uuid not null,
    bed_id uuid not null,
    check_in_date date not null,
    check_out_date date null,
    status varchar(20) not null default 'ACTIVE',
    remark varchar(500) null,
    check_out_remark varchar(500) null,
    created_at timestamptz not null,
    updated_at timestamptz null
);
create index if not exists ix_school_dormitory_assignment_history
    on school_dormitory_assignment (school_id, student_id, check_in_date desc);
create unique index if not exists ux_school_dormitory_assignment_active_student
    on school_dormitory_assignment (student_id)
    where status = 'ACTIVE';
create unique index if not exists ux_school_dormitory_assignment_active_bed
    on school_dormitory_assignment (bed_id)
    where status = 'ACTIVE';

with menu_data(system_code, parent_code, code, name, route, component, icon, sort, permission_code) as (
    values
        ('admin', null, 'school.student', '学生事务', 'school/student', null, 'iconfont icon-yonghu1', 60, 'school.student'),
        ('admin', 'school.student', 'school.student.dormitory', '宿舍分配', 'school/student/dormitory', 'school/student/Dormitory', 'iconfont icon-zhuye', 10, 'school.student.dormitory'),
        ('extjs', null, 'school.student', '学生事务', 'school/student', null, 'iconfont icon-yonghu1', 60, 'school.student'),
        ('extjs', 'school.student', 'school.student.dormitory', '宿舍分配', 'school/student/dormitory', 'school/student/Dormitory', 'iconfont icon-zhuye', 10, 'school.student.dormitory')
), resolved as (
    select d.*,
           md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           case when d.parent_code is null then null
                else md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid end as parent_id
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

