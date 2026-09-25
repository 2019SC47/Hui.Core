using Volo.Abp.Modularity;

namespace Hui.Core.Forum;

[DependsOn(typeof(ForumApplicationModule))]
public class ForumHttpApiModule : AbpModule
{
}
