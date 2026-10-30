using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class ContractAdminApplicationContractsModule : AbpModule
{
}
