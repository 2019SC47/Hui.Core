using Volo.Abp.Modularity;

namespace Hui.Core.Search;

[DependsOn(typeof(SearchApplicationModule))]
public class SearchHttpApiModule : AbpModule
{
}
