using Volo.Abp.Modularity;

namespace Hui.Core.Social.Admin;

[DependsOn(typeof(SocialDomainSharedModule))]
public class SocialAdminApplicationContractsModule : AbpModule
{
}
