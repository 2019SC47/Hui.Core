using Volo.Abp.Domain;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM;

[DependsOn(typeof(AbpDddDomainModule))]
public class SrmDomainModule : AbpModule
{
}
