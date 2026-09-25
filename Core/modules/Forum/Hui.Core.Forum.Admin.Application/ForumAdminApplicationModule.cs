using Volo.Abp.Modularity;

namespace Hui.Core.Forum.Admin;

[DependsOn(typeof(ForumAdminApplicationContractsModule), typeof(ForumDomainModule))]
public class ForumAdminApplicationModule : AbpModule
{
}
