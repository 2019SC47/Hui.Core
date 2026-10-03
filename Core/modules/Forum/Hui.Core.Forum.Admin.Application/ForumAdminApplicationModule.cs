using Volo.Abp.Modularity;
using Hui.Core.Topic;

namespace Hui.Core.Forum.Admin;

[DependsOn(
    typeof(ForumAdminApplicationContractsModule),
    typeof(ForumDomainModule),
    typeof(TopicApplicationContractsModule))]
public class ForumAdminApplicationModule : AbpModule
{
}
