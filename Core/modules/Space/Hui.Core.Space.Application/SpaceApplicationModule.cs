using Volo.Abp.Modularity;
using Hui.Core.Social;
using Hui.Core.Storage;
using Hui.Core.System;

namespace Hui.Core.Space;

[DependsOn(typeof(SpaceDomainModule), typeof(SpaceApplicationContractsModule), typeof(SocialDomainModule), typeof(StorageApplicationModule), typeof(HuiCoreSystemApplicationModule), typeof(Hui.Core.Poll.PollApplicationContractsModule))]
public class SpaceApplicationModule : AbpModule
{
}
