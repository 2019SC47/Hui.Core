using Volo.Abp.Modularity;

namespace Hui.Core.Social;

[DependsOn(typeof(SocialDomainSharedModule))]
public class SocialApplicationContractsModule : AbpModule
{
}
