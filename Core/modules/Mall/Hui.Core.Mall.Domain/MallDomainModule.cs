using Volo.Abp.Modularity;

namespace Hui.Core.Mall;

[DependsOn(typeof(MallDomainSharedModule))]
public class MallDomainModule : AbpModule
{
}

