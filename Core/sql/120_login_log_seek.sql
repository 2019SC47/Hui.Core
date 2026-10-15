-- 登录安全日志连续浏览采用时间与唯一键定位。
create index if not exists ix_sys_login_log_seek
    on sys_login_log (created_at desc, id desc);
create index if not exists ix_sys_login_log_user_seek
    on sys_login_log (user_id, created_at desc, id desc);
