using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(BlogApplicationContractsModule),
    typeof(BlogDomainModule)
)]
public class BlogApplicationModule : AbpModule
{
}
