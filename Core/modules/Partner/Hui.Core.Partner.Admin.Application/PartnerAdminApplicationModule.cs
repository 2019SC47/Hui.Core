using Hui.Core.ERP;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Partner.Admin;

[DependsOn(
    typeof(PartnerDomainModule),
    typeof(PartnerAdminApplicationContractsModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(ErpDomainModule),
    typeof(AbpDddApplicationModule))]
public class PartnerAdminApplicationModule : AbpModule
{
}
