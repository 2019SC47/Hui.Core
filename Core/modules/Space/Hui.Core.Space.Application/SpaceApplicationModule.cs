using Volo.Abp.Modularity;
using Hui.Core.Social;

namespace Hui.Core.Space;

[DependsOn(typeof(SpaceDomainModule), typeof(SpaceApplicationContractsModule), typeof(SocialDomainModule))]
public class SpaceApplicationModule : AbpModule
{
}
