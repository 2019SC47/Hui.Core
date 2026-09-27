using Volo.Abp.Modularity;

namespace Hui.Core.OA.Admin;

[DependsOn(typeof(OaAdminApplicationModule))]
public class OaAdminHttpApiModule : AbpModule
{
}

