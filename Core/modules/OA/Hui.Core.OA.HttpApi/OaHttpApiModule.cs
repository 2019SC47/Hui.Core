using Volo.Abp.Modularity;

namespace Hui.Core.OA;

[DependsOn(typeof(OaApplicationModule))]
public class OaHttpApiModule : AbpModule
{
}

