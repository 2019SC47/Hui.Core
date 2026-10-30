using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.QMS;

[DependsOn(typeof(AbpDddDomainModule))]
public class QmsDomainModule : AbpModule
{
}
