using Volo.Abp.Modularity;

namespace Hui.Core.Recommend;

[DependsOn(typeof(RecommendApplicationModule))]
public class RecommendHttpApiModule : AbpModule
{
}
