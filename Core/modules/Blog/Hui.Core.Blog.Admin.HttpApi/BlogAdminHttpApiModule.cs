using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog.Admin;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(BlogAdminApplicationModule)
)]
public class BlogAdminHttpApiModule : AbpModule
{
}
