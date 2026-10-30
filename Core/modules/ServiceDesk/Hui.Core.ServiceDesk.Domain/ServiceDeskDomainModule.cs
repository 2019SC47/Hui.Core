using Hui.Core.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.ServiceDesk;

[DependsOn(typeof(HuiCoreDomainModule))]
public class ServiceDeskDomainModule : AbpModule
{
}
