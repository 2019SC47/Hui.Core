using Volo.Abp.Modularity;

namespace Hui.Core.Mall;

[DependsOn(typeof(MallDomainModule), typeof(MallApplicationContractsModule))]
public class MallApplicationModule : AbpModule
{
}

