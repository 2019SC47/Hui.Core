using Hui.Core.EAM;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.EAM.Admin;

[DependsOn(
    typeof(EamDomainModule),
    typeof(EamAdminApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(AbpDddApplicationModule))]
public class EamAdminApplicationModule : AbpModule
{
}
