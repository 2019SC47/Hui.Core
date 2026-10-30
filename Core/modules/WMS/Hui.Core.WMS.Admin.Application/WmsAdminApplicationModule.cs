using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.WMS.Admin;

[DependsOn(typeof(WmsDomainModule), typeof(WmsAdminApplicationContractsModule), typeof(AbpDddApplicationModule))]
public class WmsAdminApplicationModule : AbpModule
{
}
