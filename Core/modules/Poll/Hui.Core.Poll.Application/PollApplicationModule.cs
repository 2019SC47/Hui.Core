using Volo.Abp.Modularity;

namespace Hui.Core.Poll;

[DependsOn(typeof(PollDomainModule), typeof(PollApplicationContractsModule))]
public class PollApplicationModule : AbpModule
{
}
