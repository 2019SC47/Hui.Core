using Volo.Abp.Modularity;

namespace Hui.Core.AI;

[DependsOn(typeof(AiApplicationModule))]
public class AiHttpApiModule : AbpModule;
