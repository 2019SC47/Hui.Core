using Volo.Abp.Modularity;

namespace Hui.Core.Poll;

[DependsOn(typeof(PollApplicationModule))]
public class PollHttpApiModule : AbpModule
{
}
