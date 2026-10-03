using Volo.Abp.Modularity;

namespace Hui.Core.Circle;

[DependsOn(typeof(CircleApplicationModule))]
public class CircleHttpApiModule : AbpModule
{
}
