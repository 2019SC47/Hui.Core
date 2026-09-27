insert into sys_function_action(id, code, name, description, enabled, created_at)
values
    (gen_random_uuid(), 'workflow.application.view', '查看流程应用', '查看 Workflow V2 应用、草稿与历史版本', true, now()),
    (gen_random_uuid(), 'workflow.application.edit', '编辑流程应用', '维护 Workflow V2 应用基本信息与设计草稿', true, now()),
    (gen_random_uuid(), 'workflow.application.publish', '发布流程应用', '发布 Workflow V2 不可变应用版本', true, now()),
    (gen_random_uuid(), 'workflow.instance.suspend', '暂停流程实例', '暂停运行中的 Workflow V2 实例', true, now()),
    (gen_random_uuid(), 'workflow.instance.resume', '恢复流程实例', '恢复已暂停的 Workflow V2 实例', true, now()),
    (gen_random_uuid(), 'workflow.instance.terminate', '终止流程实例', '异常终止 Workflow V2 实例', true, now()),
    (gen_random_uuid(), 'workflow.task.reassign', '改派流程任务', '改派尚未完成的 Workflow V2 人工任务', true, now()),
    (gen_random_uuid(), 'workflow.runtime.retry', '重试流程节点', '重试失败的 Workflow V2 Service Task', true, now()),
    (gen_random_uuid(), 'workflow.runtime.correct', '修正流程运行时', '执行高风险 Runtime Correction', true, now())
on conflict (code) do nothing;

insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, p.permission_code, now()
from sys_role r
cross join (
    values
        ('workflow.application.view'),
        ('workflow.application.edit'),
        ('workflow.application.publish'),
        ('workflow.instance.suspend'),
        ('workflow.instance.resume'),
        ('workflow.instance.terminate'),
        ('workflow.task.reassign'),
        ('workflow.runtime.retry')
) p(permission_code)
where r.code in ('SYSTEM_ADMIN', 'PLATFORM_OPS')
on conflict do nothing;

insert into sys_role_permission(role_id, permission_code, created_at)
select r.id, 'workflow.runtime.correct', now()
from sys_role r
where r.code = 'SYSTEM_ADMIN'
on conflict do nothing;

