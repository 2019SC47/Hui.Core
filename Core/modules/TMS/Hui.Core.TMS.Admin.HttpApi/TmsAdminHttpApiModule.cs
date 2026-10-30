using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.TMS.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(TmsAdminApplicationModule))]
public class TmsAdminHttpApiModule : AbpModule
{
}
