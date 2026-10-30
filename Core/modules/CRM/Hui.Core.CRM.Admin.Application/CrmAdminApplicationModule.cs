using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.CRM.Admin;

[DependsOn(typeof(CrmDomainModule), typeof(CrmAdminApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(AbpDddApplicationModule))]
public class CrmAdminApplicationModule : AbpModule
{
}
