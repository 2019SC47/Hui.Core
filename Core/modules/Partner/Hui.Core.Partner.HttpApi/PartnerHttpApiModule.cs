using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner;

[DependsOn(
    typeof(PartnerApplicationContractsModule),
    typeof(AbpAspNetCoreMvcModule))]
public class PartnerHttpApiModule : AbpModule
{
}
