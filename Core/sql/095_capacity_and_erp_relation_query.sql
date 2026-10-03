-- 千万到 8000 万级容量第一批：只补无争议反查/时间范围索引，不在普通迁移里强制分区。
-- 分区与归档按《CORE千万至8000万级容量审计》中的阈值执行。

-- ERP 单据联查：采购 -> 收货 -> 入库 -> 库存流水。
create index if not exists ix_erp_goods_receipt_order_trace
    on erp_goods_receipt (org_id, purchase_order_id, created_at desc, id);
create index if not exists ix_erp_stock_receipt_goods_trace
    on erp_stock_receipt (org_id, goods_receipt_id, created_at desc, id);
create index if not exists ix_erp_inventory_flow_source_trace
    on erp_inventory_flow (org_id, flow_type, source_id, posted_at desc, id);

-- Workflow 历史业务追踪不能只依赖“running”部分唯一索引。
create index if not exists ix_wf_business_link_biz_history
    on wf_business_link (biz_type, biz_id, created_at desc, id);
create index if not exists ix_wf_instance_org_status_time
    on wf_instance (org_id, status, started_at desc, id)
    where org_id is not null;

-- Mall 订单详情是高频路径，订单明细原表缺少 order_id 普通索引。
create index if not exists ix_mall_order_item_order
    on mall_order_item (order_id, id);

-- 用户行为反查。
create index if not exists ix_video_like_user

-- 通知未读是高频小集合，用部分索引避免把已读历史一起扫入索引热点。
create index if not exists ix_sys_notification_unread_active
    on sys_notification (user_id, created_at desc, id)
    where is_read = false;

    on video_like (user_id, created_at desc, video_id);
create index if not exists ix_video_comment_like_user
    on video_comment_like (user_id, created_at desc, comment_id);

-- School：学生个人成绩查询不能依赖 (exam_id, student_id) / (teaching_class_id, student_id) 的左前缀。
create index if not exists ix_school_exam_score_student
    on school_exam_score (student_id, exam_id);
create index if not exists ix_school_course_grade_student
    on school_course_grade (school_id, student_id, term_id, status);

-- 纯追加/近似时间顺序的大表增加小体积 BRIN，服务时间范围审计、归档和清理。
create index if not exists brin_sys_operation_log_created
    on sys_operation_log using brin (created_at);
create index if not exists brin_sys_login_log_created
    on sys_login_log using brin (created_at);
create index if not exists brin_recommend_event_created
    on recommend_event using brin (created_at);
create index if not exists brin_member_account_flow_created
    on member_account_flow using brin (created_at);
create index if not exists brin_wf_event_occurred
    on wf_event using brin (occurred_at);
create index if not exists brin_chat_message_created
    on chat_message using brin (created_at);
create index if not exists brin_sys_job_log_started
    on sys_job_log using brin (started_at);
create index if not exists brin_erp_document_relation_created
    on erp_document_relation using brin (created_at);
create index if not exists brin_erp_inventory_flow_posted
    on erp_inventory_flow using brin (posted_at);

