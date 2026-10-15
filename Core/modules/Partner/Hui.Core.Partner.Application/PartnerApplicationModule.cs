using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner;

[DependsOn(
    typeof(PartnerDomainModule),
    typeof(PartnerApplicationContractsModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(AbpDddApplicationModule))]
public class PartnerApplicationModule : AbpModule
{
}
