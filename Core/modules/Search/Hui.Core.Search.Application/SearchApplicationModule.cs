using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Search;

[DependsOn(
    typeof(SearchDomainModule),
    typeof(SearchApplicationContractsModule),
    typeof(HuiCoreSystemDomainModule))]
public class SearchApplicationModule : AbpModule
{
}
