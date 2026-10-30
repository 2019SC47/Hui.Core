using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk.Admin;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(ServiceDeskAdminApplicationModule))]
public class ServiceDeskAdminHttpApiModule : AbpModule
{
}
