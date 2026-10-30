using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Admin;

[DependsOn(typeof(ContractDomainModule), typeof(ContractAdminApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class ContractAdminApplicationModule : AbpModule
{
}
