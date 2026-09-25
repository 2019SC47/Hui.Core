using Volo.Abp.Modularity;
using Hui.Core.System;

namespace Hui.Core.Forum;

[DependsOn(typeof(ForumApplicationContractsModule), typeof(ForumDomainModule), typeof(HuiCoreSystemApplicationModule))]
public class ForumApplicationModule : AbpModule
{
}
