-- ERP 合同：主档与只追加版本，签署指定版本后冻结。
create table erp_contract (
    id uuid primary key,
    org_id uuid not null,
    document_no varchar(50) not null,
    contract_type varchar(20) not null,
    counterparty_type varchar(20) not null,
    counterparty_id uuid not null,
    project_id uuid null,
    title varchar(200) not null,
    current_version_id uuid null,
    signed_version_id uuid null,
    start_date date null,
    end_date date null,
    total_amount numeric(20,2) not null default 0,
    currency_code varchar(3) not null,
    status varchar(20) not null default 'DRAFT',
    revision integer not null default 0,
    sign_command_id uuid null,
    signed_by uuid null,
    signed_at timestamptz null,
    created_by uuid not null,
    created_at timestamptz not null,
    updated_at timestamptz null,
    unique(org_id, document_no)
);
create unique index uk_erp_contract_sign_command on erp_contract(org_id, sign_command_id) where sign_command_id is not null;
create index ix_erp_contract_scope on erp_contract(org_id, status, contract_type, created_at desc);
create index ix_erp_contract_counterparty on erp_contract(org_id, counterparty_type, counterparty_id, created_at desc);

create table erp_contract_version (
    id uuid primary key,
    contract_id uuid not null,
    version_no integer not null,
    terms text not null,
    amount numeric(20,2) not null,
    checksum varchar(64) not null,
    created_by uuid not null,
    created_at timestamptz not null,
    unique(contract_id, version_no)
);
create index ix_erp_contract_version_contract on erp_contract_version(contract_id, version_no desc);
