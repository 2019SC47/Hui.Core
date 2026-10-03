using Hui.Core.Poll;
using Volo.Abp.Modularity;

namespace Hui.Core.Circle;

[DependsOn(typeof(CircleDomainModule), typeof(CircleApplicationContractsModule), typeof(PollApplicationContractsModule))]
public class CircleApplicationModule : AbpModule
{
}
