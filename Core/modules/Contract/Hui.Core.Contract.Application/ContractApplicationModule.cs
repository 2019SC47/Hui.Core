using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Partner;

[DependsOn(typeof(ContractDomainModule), typeof(ContractApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class ContractApplicationModule : AbpModule
{
}
