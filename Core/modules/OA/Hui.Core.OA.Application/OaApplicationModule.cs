using Volo.Abp.Modularity;

namespace Hui.Core.OA;

[DependsOn(typeof(OaDomainModule), typeof(OaApplicationContractsModule))]
public class OaApplicationModule : AbpModule
{
}

