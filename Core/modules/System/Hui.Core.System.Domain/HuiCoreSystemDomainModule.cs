using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.System;

[DependsOn(
    typeof(HuiCoreDomainModule),
    typeof(HuiCoreSystemDomainSharedModule)
)]
public class HuiCoreSystemDomainModule : AbpModule
{
}

