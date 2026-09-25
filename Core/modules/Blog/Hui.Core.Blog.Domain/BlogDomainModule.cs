using Volo.Abp.Modularity;

namespace Hui.Core.Blog;

[DependsOn(typeof(BlogDomainSharedModule))]
public class BlogDomainModule : AbpModule
{
}
