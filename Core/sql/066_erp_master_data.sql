-- ERP E1 基础资料。UUID v7 由应用 IdGenerator.New() 生成；跨组织关系由应用服务验证。

create table erp_project (
    id uuid primary key,
    org_id uuid not null,
    project_no varchar(50) not null,
    name varchar(200) not null,
    manager_user_id uuid null,
    start_date date null,
    end_date date null,
    enabled boolean not null default true,
    description varchar(1000) null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_project_no unique (org_id, project_no),
    constraint ck_erp_project_dates check (end_date is null or start_date is null or end_date >= start_date)
);

create table erp_supplier (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    short_name varchar(100) null,
    contact_name varchar(100) null,
    phone varchar(50) null,
    email varchar(200) null,
    address varchar(500) null,
    tax_no varchar(100) null,
    payment_terms varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_supplier_code unique (org_id, code)
);

create table erp_customer (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    contact_name varchar(100) null,
    phone varchar(50) null,
    email varchar(200) null,
    address varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_customer_code unique (org_id, code)
);

create table erp_uom (
    id uuid primary key,
    code varchar(30) not null unique,
    name varchar(100) not null,
    precision_digits smallint not null default 4,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_erp_uom_precision check (precision_digits between 0 and 4)
);

create table erp_currency (
    id uuid primary key,
    code varchar(3) not null unique,
    name varchar(100) not null,
    decimal_digits smallint not null default 2,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_erp_currency_digits check (decimal_digits between 0 and 4)
);

create table erp_material_category (
    id uuid primary key,
    org_id uuid not null,
    parent_id uuid null,
    code varchar(50) not null,
    name varchar(100) not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_material_category_code unique (org_id, code)
);
create index ix_erp_material_category_tree on erp_material_category (org_id, parent_id, sort);

create table erp_material (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(200) not null,
    specification varchar(300) null,
    model varchar(200) null,
    category_id uuid null,
    base_uom_id uuid not null,
    stock_managed boolean not null default true,
    safety_stock numeric(18,4) not null default 0,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_material_code unique (org_id, code),
    constraint ck_erp_material_safety check (safety_stock >= 0)
);
create index ix_erp_material_category on erp_material (org_id, category_id, enabled);

create table erp_warehouse (
    id uuid primary key,
    org_id uuid not null,
    code varchar(50) not null,
    name varchar(150) not null,
    manager_user_id uuid null,
    address varchar(500) null,
    enabled boolean not null default true,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_erp_warehouse_code unique (org_id, code)
);

with menu_data(system_code, parent_code, code, name, route, component, sort) as (
    values
        ('admin', null, 'erp.home', 'ERP 基础资料', 'erp/home', null, 10),
        ('admin', 'erp.home', 'erp.master.project', '项目', 'erp/master/project', 'erp/master/Project', 10),
        ('admin', 'erp.home', 'erp.master.supplier', '供应商', 'erp/master/supplier', 'erp/master/Supplier', 20),
        ('admin', 'erp.home', 'erp.master.customer', '客户', 'erp/master/customer', 'erp/master/Customer', 30),
        ('admin', 'erp.home', 'erp.master.uom', '计量单位', 'erp/master/uom', 'erp/master/Uom', 40),
        ('admin', 'erp.home', 'erp.master.currency', '币种', 'erp/master/currency', 'erp/master/Currency', 50),
        ('admin', 'erp.home', 'erp.master.material-category', '物料分类', 'erp/master/material-category', 'erp/master/MaterialCategory', 60),
        ('admin', 'erp.home', 'erp.master.material', '物料', 'erp/master/material', 'erp/master/Material', 70),
        ('admin', 'erp.home', 'erp.master.warehouse', '仓库', 'erp/master/warehouse', 'erp/master/Warehouse', 80),
        ('extjs', null, 'erp.home', 'ERP 基础资料', 'erp/home', null, 10),
        ('extjs', 'erp.home', 'erp.master.project', '项目', 'erp/master/project', 'erp/master/Project', 10),
        ('extjs', 'erp.home', 'erp.master.supplier', '供应商', 'erp/master/supplier', 'erp/master/Supplier', 20),
        ('extjs', 'erp.home', 'erp.master.customer', '客户', 'erp/master/customer', 'erp/master/Customer', 30),
        ('extjs', 'erp.home', 'erp.master.uom', '计量单位', 'erp/master/uom', 'erp/master/Uom', 40),
        ('extjs', 'erp.home', 'erp.master.currency', '币种', 'erp/master/currency', 'erp/master/Currency', 50),
        ('extjs', 'erp.home', 'erp.master.material-category', '物料分类', 'erp/master/material-category', 'erp/master/MaterialCategory', 60),
        ('extjs', 'erp.home', 'erp.master.material', '物料', 'erp/master/material', 'erp/master/Material', 70),
        ('extjs', 'erp.home', 'erp.master.warehouse', '仓库', 'erp/master/warehouse', 'erp/master/Warehouse', 80)
), resolved as (
    select d.*,
           md5('aster.menu.' || d.system_code || '.' || d.code)::uuid as id,
           case when d.parent_code is null then null
                else md5('aster.menu.' || d.system_code || '.' || d.parent_code)::uuid end as parent_id
    from menu_data d
)
insert into sys_menu(id, parent_id, system_code, business_system_code, code, permission_code,
                     name, route, component, icon, sort, visible, enabled, created_at)
select id, parent_id, system_code, 'erp', code, code, name, route, component,
       'iconfont icon-apps', sort, true, true, now()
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


