using Hui.Core.Domain.Shared;
using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.Domain;

[DependsOn(
    typeof(HuiCoreDomainSharedModule),
    typeof(AbpDddDomainModule)
)]
public class HuiCoreDomainModule : AbpModule
{
}

