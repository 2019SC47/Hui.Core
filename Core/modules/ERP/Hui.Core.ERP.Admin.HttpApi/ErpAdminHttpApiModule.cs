using Volo.Abp.Modularity;

namespace Hui.Core.ERP.Admin;

[DependsOn(typeof(ErpAdminApplicationModule))]
public class ErpAdminHttpApiModule : AbpModule
{
}
