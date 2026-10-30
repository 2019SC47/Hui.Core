using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Partner;

[DependsOn(typeof(SrmDomainModule), typeof(SrmApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class SrmApplicationModule : AbpModule
{
}
