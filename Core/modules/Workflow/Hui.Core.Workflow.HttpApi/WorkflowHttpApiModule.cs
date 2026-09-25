using Volo.Abp.Modularity;

namespace Hui.Core.Workflow;

[DependsOn(typeof(WorkflowApplicationModule))]
public class WorkflowHttpApiModule : AbpModule
{
}
