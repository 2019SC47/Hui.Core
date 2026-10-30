using Hui.Core.ERP;
using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Drawing.Admin;

[DependsOn(
    typeof(DrawingDomainModule),
    typeof(DrawingAdminApplicationContractsModule),
    typeof(ErpDomainModule),
    typeof(StorageDomainModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class DrawingAdminApplicationModule : AbpModule
{
}
