using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.HRM;

[DependsOn(typeof(HrmDomainModule), typeof(HrmApplicationContractsModule), typeof(HuiCoreSystemDomainModule), typeof(AbpDddApplicationModule))]
public class HrmApplicationModule : AbpModule
{
}
