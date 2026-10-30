using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk;

[DependsOn(typeof(AbpAspNetCoreMvcModule), typeof(ServiceDeskApplicationModule))]
public class ServiceDeskHttpApiModule : AbpModule
{
}
