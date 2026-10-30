using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.MES.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(MesAdminApplicationModule))]
public class MesAdminHttpApiModule : AbpModule
{
}
