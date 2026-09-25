using Volo.Abp.Modularity;

namespace Hui.Core.Workflow.Admin;

[DependsOn(typeof(WorkflowAdminApplicationModule))]
public class WorkflowAdminHttpApiModule : AbpModule
{
}
