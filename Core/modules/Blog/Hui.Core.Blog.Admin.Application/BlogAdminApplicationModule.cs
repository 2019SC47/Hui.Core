using Volo.Abp.Application;
using Volo.Abp.Modularity;
using Hui.Core.Topic;

namespace Hui.Core.Blog.Admin;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(BlogAdminApplicationContractsModule),
    typeof(BlogDomainModule),
    typeof(TopicApplicationContractsModule)
)]
public class BlogAdminApplicationModule : AbpModule
{
}
