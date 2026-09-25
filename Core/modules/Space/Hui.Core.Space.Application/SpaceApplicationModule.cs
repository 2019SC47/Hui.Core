using Volo.Abp.Modularity;

namespace Hui.Core.Space;

[DependsOn(typeof(SpaceDomainModule), typeof(SpaceApplicationContractsModule))]
public class SpaceApplicationModule : AbpModule
{
}
