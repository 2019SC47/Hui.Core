alter table mall_order
    add column if not exists refunded_amount numeric(18,2) not null default 0;

create table if not exists mall_after_sale (
    id uuid primary key,
    after_sale_no varchar(40) not null,
    order_id uuid not null,
    user_id uuid not null,
    type smallint not null,
    status smallint not null default 0,
    reason varchar(500) not null,
    refund_amount numeric(18,2) not null,
    admin_remark varchar(500) null,
    created_at timestamptz not null,
    handled_at timestamptz null,
    refunded_at timestamptz null,
    canceled_at timestamptz null,
    constraint uk_mall_after_sale_no unique (after_sale_no)
);

create unique index if not exists uk_mall_after_sale_active_order
    on mall_after_sale (order_id)
    where status in (0, 1);

create index if not exists ix_mall_after_sale_user
    on mall_after_sale (user_id, status, created_at desc);

create index if not exists ix_mall_after_sale_manage
    on mall_after_sale (status, type, created_at desc);

create table if not exists mall_refund (
    id uuid primary key,
    after_sale_id uuid not null,
    order_id uuid not null,
    payment_id uuid not null,
    provider varchar(30) not null,
    amount numeric(18,2) not null,
    transaction_no varchar(100) null,
    refunded_at timestamptz not null,
    constraint uk_mall_refund_payment unique (payment_id)
);

create index if not exists ix_mall_refund_after_sale
    on mall_refund (after_sale_id, refunded_at);
