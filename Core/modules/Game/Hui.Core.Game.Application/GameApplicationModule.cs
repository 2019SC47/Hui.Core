using Volo.Abp.Modularity;
using Hui.Core.System;
using Hui.Core.Storage;

namespace Hui.Core.Game;

[DependsOn(
    typeof(GameDomainModule),
    typeof(GameApplicationContractsModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(StorageApplicationModule))]
public class GameApplicationModule : AbpModule
{
}
