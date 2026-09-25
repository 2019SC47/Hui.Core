using Volo.Abp.Modularity;

namespace Hui.Core.Space;

[DependsOn(typeof(SpaceDomainSharedModule))]
public class SpaceApplicationContractsModule : AbpModule
{
}
