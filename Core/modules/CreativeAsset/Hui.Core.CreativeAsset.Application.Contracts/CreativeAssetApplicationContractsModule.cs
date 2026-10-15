using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset;

[DependsOn(
    typeof(CreativeAssetDomainSharedModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class CreativeAssetApplicationContractsModule : AbpModule
{
}
