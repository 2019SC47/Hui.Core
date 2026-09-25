using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.Conventions;
using Volo.Abp.Modularity;

namespace Hui.Core.System;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(HuiCoreSystemApplicationModule)
)]
public class HuiCoreSystemHttpApiModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        Configure<AbpAspNetCoreMvcOptions>(options =>
        {
            options.ConventionalControllers.Create(typeof(HuiCoreSystemApplicationModule).Assembly);
        });
    }
}

