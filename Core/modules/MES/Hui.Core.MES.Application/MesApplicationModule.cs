using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.MES;

[DependsOn(
    typeof(MesDomainModule),
    typeof(MesApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class MesApplicationModule : AbpModule
{
}
