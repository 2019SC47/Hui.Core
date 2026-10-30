using Hui.Core.ERP;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.MES.Admin;

[DependsOn(
    typeof(MesDomainModule),
    typeof(MesAdminApplicationContractsModule),
    typeof(ErpDomainModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class MesAdminApplicationModule : AbpModule
{
}
