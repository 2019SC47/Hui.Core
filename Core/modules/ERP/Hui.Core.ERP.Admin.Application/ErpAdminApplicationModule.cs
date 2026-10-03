using Volo.Abp.Modularity;
using Hui.Core.System;
using Hui.Core.Workflow;

namespace Hui.Core.ERP.Admin;

[DependsOn(
    typeof(ErpDomainModule),
    typeof(ErpAdminApplicationContractsModule),
    typeof(HuiCoreSystemApplicationContractsModule),
    typeof(WorkflowApplicationContractsModule),
    typeof(WorkflowDomainSharedModule))]
public class ErpAdminApplicationModule : AbpModule
{
}
