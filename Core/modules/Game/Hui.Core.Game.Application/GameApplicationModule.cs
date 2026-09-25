using Volo.Abp.Modularity;
using Hui.Core.System;

namespace Hui.Core.Game;

[DependsOn(typeof(GameDomainModule), typeof(GameApplicationContractsModule), typeof(HuiCoreSystemApplicationModule))]
public class GameApplicationModule : AbpModule
{
}
