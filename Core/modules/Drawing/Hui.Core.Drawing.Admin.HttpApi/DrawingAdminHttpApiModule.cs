using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Drawing.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(DrawingAdminApplicationModule))]
public class DrawingAdminHttpApiModule : AbpModule
{
}
