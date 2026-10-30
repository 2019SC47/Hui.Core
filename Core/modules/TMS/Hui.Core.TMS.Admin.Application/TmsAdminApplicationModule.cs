using Hui.Core.ERP;
using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.TMS.Admin;

[DependsOn(
    typeof(TmsDomainModule),
    typeof(TmsAdminApplicationContractsModule),
    typeof(ErpDomainModule),
    typeof(StorageDomainModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class TmsAdminApplicationModule : AbpModule
{
}
