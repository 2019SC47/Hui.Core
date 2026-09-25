-- 纯动态多语言资源。

create table sys_i18n_resource (
    id uuid primary key,
    system_code varchar(32) not null,
    resource_key varchar(256) not null,
    language varchar(32) not null,
    value text not null,
    created_by uuid,
    created_at timestamptz not null,
    updated_by uuid,
    updated_at timestamptz,
    constraint uk_sys_i18n_resource unique (system_code, resource_key, language)
);

create index ix_sys_i18n_resource_load on sys_i18n_resource (language, system_code);
