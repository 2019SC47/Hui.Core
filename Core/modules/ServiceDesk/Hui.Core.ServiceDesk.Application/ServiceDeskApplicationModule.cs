using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk;

[DependsOn(
    typeof(ServiceDeskDomainModule),
    typeof(ServiceDeskApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class ServiceDeskApplicationModule : AbpModule
{
}
