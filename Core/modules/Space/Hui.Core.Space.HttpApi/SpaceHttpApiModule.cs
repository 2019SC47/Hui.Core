using Volo.Abp.Modularity;

namespace Hui.Core.Space;

[DependsOn(typeof(SpaceApplicationModule))]
public class SpaceHttpApiModule : AbpModule
{
}
