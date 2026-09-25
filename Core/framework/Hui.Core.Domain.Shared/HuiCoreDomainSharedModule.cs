using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.Domain.Shared;

[DependsOn(typeof(AbpDddDomainSharedModule))]
public class HuiCoreDomainSharedModule : AbpModule
{
}

