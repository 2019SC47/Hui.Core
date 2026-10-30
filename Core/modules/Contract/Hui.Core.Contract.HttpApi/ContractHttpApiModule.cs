using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Contract.Partner;

[DependsOn(typeof(ContractApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class ContractHttpApiModule : AbpModule
{
}
