using Hui.Core.Domain.Shared;
using Volo.Abp.Modularity;

namespace Hui.Core.System;

[DependsOn(typeof(HuiCoreDomainSharedModule))]
public class HuiCoreSystemDomainSharedModule : AbpModule
{
}

