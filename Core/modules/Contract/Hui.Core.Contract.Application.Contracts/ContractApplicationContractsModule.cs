using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Partner;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class ContractApplicationContractsModule : AbpModule
{
}
