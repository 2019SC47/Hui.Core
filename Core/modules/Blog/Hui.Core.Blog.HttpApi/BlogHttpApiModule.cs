using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Blog;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(BlogApplicationModule)
)]
public class BlogHttpApiModule : AbpModule
{
}
