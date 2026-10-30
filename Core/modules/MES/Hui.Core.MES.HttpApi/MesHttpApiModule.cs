using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.MES;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(MesApplicationModule))]
public class MesHttpApiModule : AbpModule
{
}
