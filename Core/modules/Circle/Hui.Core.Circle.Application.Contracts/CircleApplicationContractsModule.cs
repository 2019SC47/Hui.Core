using Volo.Abp.Modularity;
using Hui.Core.Poll;

namespace Hui.Core.Circle;

[DependsOn(typeof(CircleDomainSharedModule), typeof(PollApplicationContractsModule))]
public class CircleApplicationContractsModule : AbpModule
{
}
