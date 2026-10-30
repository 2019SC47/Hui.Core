using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(HrmApplicationModule))]
public class HrmHttpApiModule : AbpModule
{
}
