alter table member_checkin
    add column if not exists points_gained bigint not null default 0;

create table if not exists member_account (
    user_id uuid primary key,
    balance numeric(18,2) not null default 0,
    points bigint not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint ck_member_account_balance check (balance >= 0),
    constraint ck_member_account_points check (points >= 0)
);

create table if not exists member_account_flow (
    id uuid primary key,
    user_id uuid not null,
    asset_type varchar(16) not null,
    change_amount numeric(18,2) not null,
    balance_after numeric(18,2) not null,
    biz_type varchar(32) not null,
    biz_id uuid null,
    remark varchar(300) null,
    created_at timestamptz not null
);

create index if not exists ix_member_account_flow_user
    on member_account_flow (user_id, asset_type, created_at desc);

create unique index if not exists uk_mall_payment_order_stage
    on mall_payment (order_id, stage);

alter table mall_order add column if not exists original_amount numeric(18,2) not null default 0;
alter table mall_order add column if not exists member_discount_amount numeric(18,2) not null default 0;
alter table mall_order add column if not exists member_level varchar(16) not null default 'normal';
alter table mall_order add column if not exists member_discount_rate numeric(8,4) not null default 1;

update mall_order set original_amount = total_amount where original_amount = 0;

alter table mall_order_item add column if not exists original_unit_price numeric(18,2) not null default 0;
alter table mall_order_item add column if not exists pay_unit_price numeric(18,2) not null default 0;
alter table mall_order_item add column if not exists discount_amount numeric(18,2) not null default 0;

update mall_order_item
set original_unit_price = unit_price,
    pay_unit_price = unit_price
where original_unit_price = 0 and pay_unit_price = 0;

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '6ab251ab-86fb-4d50-9bb7-b4371f38a001', 'member.normal.checkin_points', '10', 'member', '普通会员每日签到积分', false, true, now()
where not exists (select 1 from sys_config where config_key = 'member.normal.checkin_points');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '6ab251ab-86fb-4d50-9bb7-b4371f38a002', 'member.super.checkin_points', '20', 'member', '超级会员每日签到积分', false, true, now()
where not exists (select 1 from sys_config where config_key = 'member.super.checkin_points');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '6ab251ab-86fb-4d50-9bb7-b4371f38a003', 'member.normal.mall_discount', '1.00', 'member', '普通会员商城折扣率', false, true, now()
where not exists (select 1 from sys_config where config_key = 'member.normal.mall_discount');

insert into sys_config (id, config_key, config_value, group_code, description, is_public, enabled, created_at)
select '6ab251ab-86fb-4d50-9bb7-b4371f38a004', 'member.super.mall_discount', '0.95', 'member', '超级会员商城折扣率', false, true, now()
where not exists (select 1 from sys_config where config_key = 'member.super.mall_discount');

