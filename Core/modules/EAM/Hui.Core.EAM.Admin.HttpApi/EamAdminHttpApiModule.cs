using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.EAM.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(EamAdminApplicationModule))]
public class EamAdminHttpApiModule : AbpModule
{
}
