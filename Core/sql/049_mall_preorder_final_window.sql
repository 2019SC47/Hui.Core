alter table mall_order add column if not exists final_pay_start_at timestamptz null;
alter table mall_order add column if not exists final_pay_end_at timestamptz null;

create index if not exists ix_mall_order_expire
    on mall_order (expire_at, order_status, payment_status)
    where expire_at is not null;
