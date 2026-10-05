-- Normalize open WorkItem actions to stable semantic action codes.

update sys_work_item
set actions = '[{"Code":"workflow.task.open","Label":"办理审批","Behavior":"navigate","IsPrimary":true,"Enabled":true,"RequiresClaim":false},{"Code":"workflow.approve","Label":"同意","Behavior":"command","IsPrimary":false,"Enabled":true,"RequiresClaim":false},{"Code":"workflow.reject","Label":"驳回","Behavior":"command","IsPrimary":false,"Enabled":true,"RequiresClaim":false}]'::jsonb,
    updated_at = now()
where source = 'workflow'
  and status = 'open';

update sys_work_item
set actions = '[{"Code":"oa.task.complete","Label":"完成任务","Behavior":"command","IsPrimary":true,"Enabled":true,"RequiresClaim":false}]'::jsonb,
    updated_at = now()
where source = 'oa-task'
  and status = 'open';

update sys_work_item
set actions = '[{"Code":"erp.purchase.request.open","Label":"采购处理","Behavior":"navigate","IsPrimary":true,"RequiredPermissionCode":"erp.purchase.request","Eligible":true,"Enabled":true,"RequiresClaim":false}]'::jsonb,
    updated_at = now()
where source = 'erp-purchase-request-sourcing'
  and status = 'open';
