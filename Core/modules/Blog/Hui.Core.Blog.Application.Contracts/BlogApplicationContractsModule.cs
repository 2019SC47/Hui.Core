using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog;

[DependsOn(
    typeof(AbpDddApplicationContractsModule),
    typeof(BlogDomainSharedModule)
)]
public class BlogApplicationContractsModule : AbpModule
{
}
