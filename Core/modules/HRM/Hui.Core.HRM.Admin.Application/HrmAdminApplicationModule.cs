using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM.Admin;

[DependsOn(typeof(HrmDomainModule), typeof(HrmAdminApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(AbpDddApplicationModule))]
public class HrmAdminApplicationModule : AbpModule
{
}
