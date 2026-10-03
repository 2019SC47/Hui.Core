using Volo.Abp.Modularity;

namespace Hui.Core.Poll;

[DependsOn(typeof(PollDomainSharedModule))]
public class PollApplicationContractsModule : AbpModule
{
}
