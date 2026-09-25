using Volo.Abp.Application;
using Volo.Abp.Modularity;
using Hui.Core.Storage;
using Hui.Core.System;

namespace Hui.Core.Blog;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(BlogApplicationContractsModule),
    typeof(BlogDomainModule),
    typeof(StorageApplicationModule),
    typeof(HuiCoreSystemApplicationModule)
)]
public class BlogApplicationModule : AbpModule
{
}
