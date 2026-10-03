using Volo.Abp.Modularity;
using Hui.Core.System;
using Hui.Core.Topic;

namespace Hui.Core.Forum;

[DependsOn(
    typeof(ForumApplicationContractsModule),
    typeof(ForumDomainModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(Hui.Core.Poll.PollApplicationContractsModule),
    typeof(TopicApplicationContractsModule))]
public class ForumApplicationModule : AbpModule
{
}
