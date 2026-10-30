using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Admin;

[DependsOn(typeof(SrmDomainModule), typeof(SrmAdminApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class SrmAdminApplicationModule : AbpModule
{
}
