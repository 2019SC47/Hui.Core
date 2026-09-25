using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Social;

[DependsOn(typeof(SocialDomainModule), typeof(SocialApplicationContractsModule), typeof(HuiCoreSystemDomainModule))]
public class SocialApplicationModule : AbpModule
{
}
