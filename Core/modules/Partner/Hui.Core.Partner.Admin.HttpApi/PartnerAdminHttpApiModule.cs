using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner.Admin;

[DependsOn(
    typeof(PartnerAdminApplicationContractsModule),
    typeof(AbpAspNetCoreMvcModule))]
public class PartnerAdminHttpApiModule : AbpModule
{
}
