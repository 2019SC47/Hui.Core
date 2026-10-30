using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk.Admin;

[DependsOn(
    typeof(ServiceDeskDomainModule),
    typeof(ServiceDeskAdminApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class ServiceDeskAdminApplicationModule : AbpModule
{
}
