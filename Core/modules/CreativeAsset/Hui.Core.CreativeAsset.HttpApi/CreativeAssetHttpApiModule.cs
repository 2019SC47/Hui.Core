using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset;

[DependsOn(
    typeof(CreativeAssetApplicationContractsModule),
    typeof(AbpAspNetCoreMvcModule)
)]
public class CreativeAssetHttpApiModule : AbpModule
{
}
