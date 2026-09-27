using Volo.Abp.Modularity;
using Hui.Core.Workflow;

namespace Hui.Core.ERP.Admin;

[DependsOn(typeof(ErpDomainModule), typeof(ErpAdminApplicationContractsModule), typeof(WorkflowDomainSharedModule))]
public class ErpAdminApplicationModule : AbpModule
{
}
