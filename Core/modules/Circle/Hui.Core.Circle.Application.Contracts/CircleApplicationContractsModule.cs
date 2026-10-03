using Volo.Abp.Modularity;

namespace Hui.Core.Circle;

[DependsOn(typeof(CircleDomainSharedModule))]
public class CircleApplicationContractsModule : AbpModule
{
}
