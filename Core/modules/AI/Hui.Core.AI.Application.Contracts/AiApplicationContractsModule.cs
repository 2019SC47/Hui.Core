using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.AI;

[DependsOn(typeof(AbpDddApplicationContractsModule))]
public class AiApplicationContractsModule : AbpModule;
