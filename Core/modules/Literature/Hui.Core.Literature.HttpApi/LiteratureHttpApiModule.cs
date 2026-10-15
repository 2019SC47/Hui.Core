using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Literature;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(LiteratureApplicationModule)
)]
public class LiteratureHttpApiModule : AbpModule
{
}
