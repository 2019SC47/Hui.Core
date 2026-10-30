using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk.Admin;

[DependsOn(typeof(ServiceDeskApplicationContractsModule), typeof(AbpDddApplicationContractsModule))]
public class ServiceDeskAdminApplicationContractsModule : AbpModule
{
}
