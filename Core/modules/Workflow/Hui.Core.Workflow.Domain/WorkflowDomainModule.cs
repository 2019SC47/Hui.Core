using Volo.Abp.Modularity;

namespace Hui.Core.Workflow;

[DependsOn(typeof(WorkflowDomainSharedModule))]
public class WorkflowDomainModule : AbpModule
{
}
