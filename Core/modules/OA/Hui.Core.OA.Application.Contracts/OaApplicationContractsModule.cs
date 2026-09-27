using Volo.Abp.Modularity;

namespace Hui.Core.OA;

[DependsOn(typeof(OaDomainSharedModule))]
public class OaApplicationContractsModule : AbpModule
{
}

