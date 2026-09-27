create table if not exists mall_country (
    id uuid primary key,
    code varchar(10) not null,
    name varchar(100) not null,
    phone_code varchar(20) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_mall_country_code unique (code)
);

create table if not exists mall_region (
    id uuid primary key,
    country_id uuid not null,
    parent_id uuid null,
    code varchar(30) not null,
    name varchar(100) not null,
    level smallint not null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_mall_region_country_code unique (country_id, code)
);

create index if not exists ix_mall_region_tree
    on mall_region (country_id, parent_id, level, sort, name);

create table if not exists mall_delivery_company (
    id uuid primary key,
    code varchar(30) not null,
    name varchar(100) not null,
    website varchar(500) null,
    tracking_url_template varchar(1000) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_mall_delivery_company_code unique (code)
);

alter table mall_address add column if not exists country_id uuid null;
alter table mall_address add column if not exists country varchar(100) null;
alter table mall_address add column if not exists province_region_id uuid null;
alter table mall_address add column if not exists city_region_id uuid null;
alter table mall_address add column if not exists district_region_id uuid null;

alter table mall_delivery add column if not exists delivery_company_id uuid null;

insert into mall_country (id, code, name, phone_code, sort, enabled, created_at)
values
    ('10000000-0000-0000-0000-000000000001', 'CN', '中国', '+86', 1, true, now()),
    ('10000000-0000-0000-0000-000000000002', 'US', '美国', '+1', 2, true, now()),
    ('10000000-0000-0000-0000-000000000003', 'JP', '日本', '+81', 3, true, now()),
    ('10000000-0000-0000-0000-000000000004', 'KR', '韩国', '+82', 4, true, now())
on conflict (code) do nothing;

insert into mall_delivery_company (id, code, name, website, sort, enabled, created_at)
values
    ('20000000-0000-0000-0000-000000000001', 'SF', '顺丰速运', 'https://www.sf-express.com', 1, true, now()),
    ('20000000-0000-0000-0000-000000000002', 'JD', '京东物流', 'https://www.jdl.com', 2, true, now()),
    ('20000000-0000-0000-0000-000000000003', 'ZTO', '中通快递', 'https://www.zto.com', 3, true, now()),
    ('20000000-0000-0000-0000-000000000004', 'YTO', '圆通速递', 'https://www.yto.net.cn', 4, true, now()),
    ('20000000-0000-0000-0000-000000000005', 'STO', '申通快递', 'https://www.sto.cn', 5, true, now()),
    ('20000000-0000-0000-0000-000000000006', 'YD', '韵达快递', 'https://www.yundaex.com', 6, true, now()),
    ('20000000-0000-0000-0000-000000000007', 'EMS', '中国邮政 EMS', 'https://www.ems.com.cn', 7, true, now())
on conflict (code) do nothing;
