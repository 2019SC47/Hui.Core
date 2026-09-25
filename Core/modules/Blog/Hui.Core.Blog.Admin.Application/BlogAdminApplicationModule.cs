using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog.Admin;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(BlogAdminApplicationContractsModule),
    typeof(BlogDomainModule)
)]
public class BlogAdminApplicationModule : AbpModule
{
}
