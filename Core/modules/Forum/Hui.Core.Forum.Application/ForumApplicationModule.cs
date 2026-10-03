using Volo.Abp.Modularity;
using Hui.Core.System;

namespace Hui.Core.Forum;

[DependsOn(typeof(ForumApplicationContractsModule), typeof(ForumDomainModule), typeof(HuiCoreSystemApplicationModule), typeof(Hui.Core.Poll.PollApplicationContractsModule))]
public class ForumApplicationModule : AbpModule
{
}
