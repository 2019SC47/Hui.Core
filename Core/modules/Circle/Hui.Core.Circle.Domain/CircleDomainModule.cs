using Volo.Abp.Modularity;

namespace Hui.Core.Circle;

[DependsOn(typeof(CircleDomainSharedModule))]
public class CircleDomainModule : AbpModule
{
}
