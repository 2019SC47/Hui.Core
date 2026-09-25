using Asp.Versioning;
using Hui.Core.System.Authorization;
using Microsoft.Extensions.DependencyInjection;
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
        context.Services.AddHostedService<ApiActionSyncService>();
    }

    public override void PreConfigureServices(ServiceConfigurationContext context)
    {
        PreConfigure<AbpAspNetCoreMvcOptions>(options =>
        {
            options.ConventionalControllers.Create(
                typeof(HuiCoreSystemApplicationModule).Assembly,
                controller =>
                {
                    controller.RootPath = "v1";
                    controller.ApiVersions.Add(new ApiVersion(1, 0));
                });
        });
    }
}

