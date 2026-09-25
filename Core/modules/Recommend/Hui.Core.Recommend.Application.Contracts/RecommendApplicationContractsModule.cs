using Volo.Abp.Modularity;

namespace Hui.Core.Recommend;

[DependsOn(typeof(RecommendDomainSharedModule))]
public class RecommendApplicationContractsModule : AbpModule
{
}
