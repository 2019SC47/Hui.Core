using Volo.Abp.Modularity;

namespace Hui.Core.Workflow;

[DependsOn(typeof(WorkflowApplicationContractsModule), typeof(WorkflowDomainModule))]
public class WorkflowApplicationModule : AbpModule
{
}
