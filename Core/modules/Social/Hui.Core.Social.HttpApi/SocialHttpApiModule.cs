using Volo.Abp.Modularity;

namespace Hui.Core.Social;

[DependsOn(typeof(SocialApplicationModule))]
public class SocialHttpApiModule : AbpModule
{
}
