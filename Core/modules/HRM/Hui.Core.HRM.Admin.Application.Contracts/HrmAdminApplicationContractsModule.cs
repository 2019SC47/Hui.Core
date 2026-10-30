using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class HrmAdminApplicationContractsModule : AbpModule
{
}
