using Volo.Abp.Modularity;

namespace Hui.Core.Recommend;

[DependsOn(typeof(RecommendDomainModule), typeof(RecommendApplicationContractsModule))]
public class RecommendApplicationModule : AbpModule
{
}
