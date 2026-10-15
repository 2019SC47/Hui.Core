using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CreativeAsset.Admin;

[DependsOn(
    typeof(CreativeAssetAdminApplicationContractsModule),
    typeof(CreativeAssetDomainModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(AbpDddApplicationModule)
)]
public class CreativeAssetAdminApplicationModule : AbpModule
{
}
