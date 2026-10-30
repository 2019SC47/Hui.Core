using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.WMS.Admin;

[DependsOn(typeof(WmsAdminApplicationContractsModule), typeof(AbpAspNetCoreMvcModule))]
public class WmsAdminHttpApiModule : AbpModule
{
}
