using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Literature.Admin;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(LiteratureAdminApplicationModule)
)]
public class LiteratureAdminHttpApiModule : AbpModule
{
}
