using Volo.Abp.Modularity;

namespace Hui.Core.Mall;

[DependsOn(typeof(MallApplicationModule))]
public class MallHttpApiModule : AbpModule
{
}

