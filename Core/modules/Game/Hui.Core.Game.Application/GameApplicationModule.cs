using Volo.Abp.Modularity;

namespace Hui.Core.Game;

[DependsOn(typeof(GameDomainModule), typeof(GameApplicationContractsModule))]
public class GameApplicationModule : AbpModule
{
}
