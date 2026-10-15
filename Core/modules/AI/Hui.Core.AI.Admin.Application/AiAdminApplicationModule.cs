using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.AI.Admin;

[DependsOn(typeof(AbpDddApplicationModule), typeof(AiAdminApplicationContractsModule), typeof(AiDomainModule))]
public class AiAdminApplicationModule : AbpModule
{
}
