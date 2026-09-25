using Volo.Abp.Modularity;

namespace Hui.Core.Forum.Admin;

[DependsOn(typeof(ForumAdminApplicationModule))]
public class ForumAdminHttpApiModule : AbpModule
{
}
