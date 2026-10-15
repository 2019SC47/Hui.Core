using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset.Admin;

[DependsOn(
    typeof(CreativeAssetApplicationContractsModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class CreativeAssetAdminApplicationContractsModule : AbpModule
{
}
