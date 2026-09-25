using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.System;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(HuiCoreSystemApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule)
)]
public class HuiCoreSystemApplicationModule : AbpModule
{
}

