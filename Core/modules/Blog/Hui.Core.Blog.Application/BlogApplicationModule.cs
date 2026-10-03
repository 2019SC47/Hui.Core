using Volo.Abp.Application;
using Volo.Abp.Modularity;
using Hui.Core.Storage;
using Hui.Core.System;
using Hui.Core.Topic;

namespace Hui.Core.Blog;

[DependsOn(
    typeof(AbpDddApplicationModule),
    typeof(BlogApplicationContractsModule),
    typeof(BlogDomainModule),
    typeof(StorageApplicationModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(TopicApplicationContractsModule)
)]
public class BlogApplicationModule : AbpModule
{
}
