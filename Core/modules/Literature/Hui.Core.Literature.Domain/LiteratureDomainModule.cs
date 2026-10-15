using Volo.Abp.Modularity;

namespace Hui.Core.Literature;

[DependsOn(typeof(LiteratureDomainSharedModule))]
public class LiteratureDomainModule : AbpModule
{
}
