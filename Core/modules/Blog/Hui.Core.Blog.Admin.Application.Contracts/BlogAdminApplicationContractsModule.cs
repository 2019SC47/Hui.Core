using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog.Admin;

[DependsOn(
    typeof(AbpDddApplicationContractsModule),
    typeof(BlogDomainSharedModule)
)]
public class BlogAdminApplicationContractsModule : AbpModule
{
}
