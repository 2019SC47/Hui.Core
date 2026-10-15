using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.AI.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule), typeof(AiDomainSharedModule))]
public class AiAdminApplicationContractsModule : AbpModule
{
}
