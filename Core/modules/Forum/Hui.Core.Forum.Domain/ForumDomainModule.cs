using Volo.Abp.Modularity;

namespace Hui.Core.Forum;

[DependsOn(typeof(ForumDomainSharedModule))]
public class ForumDomainModule : AbpModule
{
}
