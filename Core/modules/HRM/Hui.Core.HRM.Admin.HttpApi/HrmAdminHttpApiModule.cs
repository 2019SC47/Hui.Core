using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(HrmAdminApplicationModule))]
public class HrmAdminHttpApiModule : AbpModule
{
}
