using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.SRM.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class SrmAdminApplicationContractsModule : AbpModule
{
}
