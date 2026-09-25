using Volo.Abp.Modularity;

namespace Hui.Core.Space.Admin;

[DependsOn(typeof(SpaceAdminApplicationModule))]
public class SpaceAdminHttpApiModule : AbpModule
{
}
