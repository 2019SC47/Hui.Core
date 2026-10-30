using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.WMS;

[DependsOn(typeof(AbpDddDomainModule))]
public class WmsDomainModule : AbpModule
{
}
