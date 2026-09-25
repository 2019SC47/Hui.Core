using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.System;

[DependsOn(
    typeof(AbpDddApplicationContractsModule),
    typeof(HuiCoreSystemDomainSharedModule)
)]
public class HuiCoreSystemApplicationContractsModule : AbpModule
{
}

