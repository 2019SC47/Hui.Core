using Volo.Abp.Modularity;

namespace Hui.Core.Forum;

[DependsOn(typeof(ForumApplicationContractsModule), typeof(ForumDomainModule))]
public class ForumApplicationModule : AbpModule
{
}
