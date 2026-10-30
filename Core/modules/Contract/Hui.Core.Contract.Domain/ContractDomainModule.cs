using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract;

[DependsOn(typeof(AbpDddDomainModule))]
public class ContractDomainModule : AbpModule
{
}
