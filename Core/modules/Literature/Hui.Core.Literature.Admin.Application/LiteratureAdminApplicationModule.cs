using Hui.Core.Search;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Literature.Admin;

[DependsOn(
    typeof(LiteratureAdminApplicationContractsModule),
    typeof(LiteratureDomainModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(SearchApplicationContractsModule),
    typeof(AbpDddApplicationModule)
)]
public class LiteratureAdminApplicationModule : AbpModule
{
}
