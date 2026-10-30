using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.WMS.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class WmsAdminApplicationContractsModule : AbpModule
{
}
