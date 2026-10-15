using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset.Admin;

[DependsOn(
    typeof(CreativeAssetAdminApplicationContractsModule),
    typeof(AbpAspNetCoreMvcModule)
)]
public class CreativeAssetAdminHttpApiModule : AbpModule
{
}
