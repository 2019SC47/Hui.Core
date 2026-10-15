using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.AI.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(AiAdminApplicationModule))]
public class AiAdminHttpApiModule : AbpModule
{
}
