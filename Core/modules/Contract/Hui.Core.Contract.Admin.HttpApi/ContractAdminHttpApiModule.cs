using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Admin;

[DependsOn(typeof(ContractAdminApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class ContractAdminHttpApiModule : AbpModule
{
}
