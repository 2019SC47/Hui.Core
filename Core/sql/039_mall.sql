create table if not exists mall_category (
    id uuid primary key,
    parent_id uuid null,
    name varchar(100) not null,
    icon varchar(255) null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null
);

create table if not exists mall_ip (
    id uuid primary key,
    name varchar(150) not null,
    cover varchar(1024) null,
    description text null,
    sort integer not null default 0,
    enabled boolean not null default true,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create table if not exists mall_product (
    id uuid primary key,
    category_id uuid not null,
    ip_id uuid null,
    name varchar(200) not null,
    subtitle varchar(300) null,
    cover varchar(1024) null,
    detail_content text null,
    sale_type smallint not null default 0,
    status smallint not null default 0,
    is_recommend boolean not null default false,
    is_new boolean not null default false,
    sort integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create table if not exists mall_sku (
    id uuid primary key,
    product_id uuid not null,
    sku_name varchar(200) not null,
    spec_values_json text null,
    price numeric(18,2) not null,
    original_price numeric(18,2) null,
    stock integer not null default 0,
    locked_stock integer not null default 0,
    sold_count integer not null default 0,
    deposit_amount numeric(18,2) null,
    final_amount numeric(18,2) null,
    final_pay_start timestamptz null,
    final_pay_end timestamptz null,
    enabled boolean not null default true,
    sort integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create table if not exists mall_cart (
    id uuid primary key,
    user_id uuid not null,
    sku_id uuid not null,
    quantity integer not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    constraint uk_mall_cart_user_sku unique (user_id, sku_id)
);

create table if not exists mall_favorite (
    id uuid primary key,
    user_id uuid not null,
    product_id uuid not null,
    created_at timestamptz not null,
    constraint uk_mall_favorite_user_product unique (user_id, product_id)
);

create table if not exists mall_address (
    id uuid primary key,
    user_id uuid not null,
    receiver_name varchar(100) not null,
    phone varchar(30) not null,
    province varchar(100) not null,
    city varchar(100) not null,
    district varchar(100) null,
    detail varchar(300) not null,
    postal_code varchar(20) null,
    is_default boolean not null default false,
    created_at timestamptz not null,
    updated_at timestamptz null
);

create table if not exists mall_order (
    id uuid primary key,
    order_no varchar(40) not null,
    user_id uuid not null,
    address_id uuid null,
    receiver_name varchar(100) not null,
    receiver_phone varchar(30) not null,
    receiver_address varchar(600) not null,
    total_amount numeric(18,2) not null,
    payable_amount numeric(18,2) not null,
    paid_amount numeric(18,2) not null default 0,
    order_status smallint not null default 0,
    payment_status smallint not null default 0,
    preorder_status smallint not null default 0,
    remark varchar(500) null,
    expire_at timestamptz null,
    created_at timestamptz not null,
    paid_at timestamptz null,
    shipped_at timestamptz null,
    completed_at timestamptz null,
    canceled_at timestamptz null,
    constraint uk_mall_order_no unique (order_no)
);

create table if not exists mall_order_item (
    id uuid primary key,
    order_id uuid not null,
    product_id uuid not null,
    sku_id uuid not null,
    product_name varchar(200) not null,
    sku_name varchar(200) not null,
    cover varchar(1024) null,
    spec_json text null,
    unit_price numeric(18,2) not null,
    deposit_amount numeric(18,2) null,
    final_amount numeric(18,2) null,
    quantity integer not null,
    total_amount numeric(18,2) not null
);

create table if not exists mall_payment (
    id uuid primary key,
    order_id uuid not null,
    stage varchar(20) not null,
    provider varchar(30) not null,
    transaction_no varchar(100) null,
    amount numeric(18,2) not null,
    status smallint not null default 0,
    paid_at timestamptz null,
    created_at timestamptz not null
);

create table if not exists mall_delivery (
    id uuid primary key,
    order_id uuid not null,
    company varchar(100) not null,
    tracking_no varchar(100) not null,
    shipped_at timestamptz not null,
    created_at timestamptz not null,
    constraint uk_mall_delivery_order unique (order_id)
);

create index if not exists ix_mall_product_list on mall_product (status, category_id, ip_id, sort desc, created_at desc);
create index if not exists ix_mall_sku_product on mall_sku (product_id, enabled, sort);
create index if not exists ix_mall_order_user on mall_order (user_id, order_status, created_at desc);
create index if not exists ix_mall_order_manage on mall_order (order_status, payment_status, created_at desc);

