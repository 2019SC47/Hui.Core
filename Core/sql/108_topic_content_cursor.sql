-- Topic 聚合内容使用绑定时间 + 类型 + 目标 UUID 三游标倒序。
drop index if exists ix_topic_binding_topic_created;
create index if not exists ix_topic_binding_topic_created
    on topic_binding (topic_id, created_at desc, target_type desc, target_id desc);
