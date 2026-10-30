using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class ServiceDeskApplicationContractsModule : AbpModule
{
}
