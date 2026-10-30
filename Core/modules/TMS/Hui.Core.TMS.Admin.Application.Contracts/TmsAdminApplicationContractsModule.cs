using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.TMS.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class TmsAdminApplicationContractsModule : AbpModule
{
}
