using Hui.Core.Game;
using Hui.Core.Mall;
using Hui.Core.Podcast;
using Hui.Core.Recommend;
using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Search;

[DependsOn(
    typeof(SearchDomainModule),
    typeof(SearchApplicationContractsModule),
    typeof(RecommendDomainModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(PodcastDomainModule),
    typeof(GameDomainModule),
    typeof(MallDomainModule))]
public class SearchApplicationModule : AbpModule
{
}
