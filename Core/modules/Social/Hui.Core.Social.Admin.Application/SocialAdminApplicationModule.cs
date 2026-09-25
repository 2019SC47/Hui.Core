using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Social.Admin;

[DependsOn(typeof(SocialDomainModule), typeof(SocialAdminApplicationContractsModule), typeof(HuiCoreSystemDomainModule))]
public class SocialAdminApplicationModule : AbpModule
{
}
