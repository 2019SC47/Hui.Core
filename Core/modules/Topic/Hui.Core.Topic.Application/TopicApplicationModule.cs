using Volo.Abp.Modularity;
using Hui.Core.Blog;
using Hui.Core.Forum;
using Hui.Core.Space;
using Hui.Core.Video;

namespace Hui.Core.Topic;

[DependsOn(
    typeof(TopicDomainModule),
    typeof(TopicApplicationContractsModule),
    typeof(BlogDomainModule),
    typeof(ForumDomainModule),
    typeof(SpaceDomainModule),
    typeof(VideoDomainModule))]
public class TopicApplicationModule : AbpModule
{
}
