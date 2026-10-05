-- Work-item reconcile scheduling and ERP purchaser fixed role.

alter table if exists sys_work_item
    add column if not exists required_permission_code varchar(128) null;

insert into sys_fixed_role(id, code, name, description, created_at)
select gen_random_uuid(),
       'PURCHASER',
       '采购员',
       '负责已审批请购的询价、定标与采购订单处理',
       now()
where not exists (select 1 from sys_fixed_role where code = 'PURCHASER');

insert into sys_job (id, code, name, job_class, cron, args, enabled, created_at)
select gen_random_uuid(),
       'work-item-reconcile',
       '统一待办投影校准',
       'Hui.Core.Workflow.WorkItemReconcileJob, Hui.Core.Workflow.Application',
       '0 */30 * * * ?',
       null,
       true,
       now()
where not exists (select 1 from sys_job where code = 'work-item-reconcile');
