using Volo.Abp.Modularity;
using Hui.Core.System;
using Hui.Core.Workflow;
using Hui.Core.AI;

namespace Hui.Core.ERP.Admin;

[DependsOn(
    typeof(AiApplicationModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(ErpDomainModule),
    typeof(ErpAdminApplicationContractsModule),
    typeof(HuiCoreSystemApplicationContractsModule),
    typeof(WorkflowApplicationContractsModule),
    typeof(WorkflowDomainSharedModule))]
public class ErpAdminApplicationModule : AbpModule
{
}
