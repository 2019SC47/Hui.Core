using Volo.Abp.Modularity;

namespace Hui.Core.Game;

[DependsOn(typeof(GameDomainSharedModule))]
public class GameApplicationContractsModule : AbpModule
{
}
