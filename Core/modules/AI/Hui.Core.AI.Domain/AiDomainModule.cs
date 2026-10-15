using Volo.Abp.Modularity;

namespace Hui.Core.AI;

[DependsOn(typeof(AiDomainSharedModule))]
public class AiDomainModule : AbpModule
{
}
