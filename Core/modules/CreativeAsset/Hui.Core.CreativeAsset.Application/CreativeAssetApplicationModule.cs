using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset;

[DependsOn(
    typeof(CreativeAssetApplicationContractsModule),
    typeof(CreativeAssetDomainModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(StorageApplicationModule),
    typeof(AbpDddApplicationModule)
)]
public class CreativeAssetApplicationModule : AbpModule
{
}
