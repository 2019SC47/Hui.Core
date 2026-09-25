using Volo.Abp.Modularity;

namespace Hui.Core.Workflow.Admin;

[DependsOn(typeof(WorkflowAdminApplicationContractsModule), typeof(WorkflowDomainModule))]
public class WorkflowAdminApplicationModule : AbpModule
{
}
