using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset;

[DependsOn(
    typeof(CreativeAssetDomainSharedModule),
    typeof(AbpDddDomainModule)
)]
public class CreativeAssetDomainModule : AbpModule
{
}
