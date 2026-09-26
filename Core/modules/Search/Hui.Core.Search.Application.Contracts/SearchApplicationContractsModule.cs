using Volo.Abp.Modularity;

namespace Hui.Core.Search;

[DependsOn(typeof(SearchDomainSharedModule))]
public class SearchApplicationContractsModule : AbpModule
{
}
