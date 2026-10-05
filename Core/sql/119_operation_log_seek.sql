-- 高增长审计连续浏览：时间与唯一键组成稳定的范围索引。
create index if not exists ix_sys_operation_log_seek
    on sys_operation_log (created_at desc, id desc);
create index if not exists ix_sys_operation_log_org_seek
    on sys_operation_log (org_id, created_at desc, id desc);
create index if not exists ix_sys_operation_log_user_seek
    on sys_operation_log (user_id, created_at desc, id desc);
