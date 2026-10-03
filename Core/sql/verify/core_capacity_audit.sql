-- CORE 容量巡检。只读，不修改结构。
-- 建议在压测、预生产和生产低峰执行，重点观察热点表，不以估算行数单独决定分区。

-- 1. 表容量、活跃/死亡元组、扫描结构。
select
    schemaname,
    relname as table_name,
    n_live_tup as estimated_rows,
    n_dead_tup as dead_rows,
    seq_scan,
    idx_scan,
    case when seq_scan + idx_scan = 0 then 0
         else round(idx_scan::numeric * 100 / (seq_scan + idx_scan), 2) end as index_scan_pct,
    pg_size_pretty(pg_total_relation_size(relid)) as total_size,
    pg_size_pretty(pg_relation_size(relid)) as table_size,
    pg_size_pretty(pg_indexes_size(relid)) as index_size,
    last_analyze,
    last_autoanalyze,
    last_vacuum,
    last_autovacuum
from pg_stat_user_tables
order by pg_total_relation_size(relid) desc, n_live_tup desc;

-- 2. 大表索引使用情况。idx_scan 长期为 0 的大索引需要结合业务确认后再删除。
select
    schemaname,
    relname as table_name,
    indexrelname as index_name,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    pg_size_pretty(pg_relation_size(indexrelid)) as index_size
from pg_stat_user_indexes
order by pg_relation_size(indexrelid) desc, idx_scan;

-- 3. 死元组比例。持续高比例通常意味着 autovacuum 参数需要按表下调。
select
    schemaname,
    relname as table_name,
    n_live_tup,
    n_dead_tup,
    round(n_dead_tup::numeric * 100 / greatest(n_live_tup + n_dead_tup, 1), 2) as dead_pct,
    last_autovacuum,
    last_autoanalyze
from pg_stat_user_tables
where n_dead_tup > 10000
order by dead_pct desc, n_dead_tup desc;

-- 4. 重点高增长表容量。
select
    c.relname as table_name,
    coalesce(s.n_live_tup, 0) as estimated_rows,
    pg_size_pretty(pg_total_relation_size(c.oid)) as total_size,
    pg_size_pretty(pg_indexes_size(c.oid)) as index_size
from pg_class c
left join pg_stat_user_tables s on s.relid = c.oid
where c.relkind in ('r','p')
  and c.relname in (
      'sys_operation_log', 'sys_login_log', 'sys_notification', 'sys_job_log',
      'chat_message', 'recommend_event', 'member_account_flow',
      'blog_comment', 'forum_reply', 'space_comment', 'video_comment', 'video_danmaku',
      'wf_instance', 'wf_task', 'wf_task_actor', 'wf_event', 'wf_business_link',
      'mall_order', 'mall_order_item', 'mall_payment',
      'school_attendance_record', 'school_exam_score', 'school_course_grade',
      'erp_inventory_flow', 'erp_payment_allocation'
  )
order by pg_total_relation_size(c.oid) desc;

-- 5. 当前长事务。长事务会阻塞 VACUUM 清理，通常比单纯行数更危险。
select
    pid,
    usename,
    application_name,
    state,
    now() - xact_start as transaction_age,
    now() - query_start as query_age,
    wait_event_type,
    wait_event,
    left(query, 500) as query
from pg_stat_activity
where datname = current_database()
  and pid <> pg_backend_pid()
  and xact_start is not null
order by xact_start;

-- 6. 若已安装 pg_stat_statements，可额外执行：
-- select calls, total_exec_time, mean_exec_time, rows, left(query, 500)
-- from pg_stat_statements
-- order by total_exec_time desc
-- limit 50;
