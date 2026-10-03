using Hui.Core.Poll;
using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Circle;

[DependsOn(
    typeof(CircleDomainModule),
    typeof(CircleApplicationContractsModule),
    typeof(PollApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule))]
public class CircleApplicationModule : AbpModule
{
}
