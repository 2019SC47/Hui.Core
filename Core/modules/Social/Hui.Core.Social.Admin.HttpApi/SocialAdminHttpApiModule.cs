using Volo.Abp.Modularity;

namespace Hui.Core.Social.Admin;

[DependsOn(typeof(SocialAdminApplicationModule))]
public class SocialAdminHttpApiModule : AbpModule
{
}
