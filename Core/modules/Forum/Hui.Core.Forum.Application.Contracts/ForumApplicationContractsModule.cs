using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Forum;

[DependsOn(typeof(AbpDddApplicationContractsModule), typeof(ForumDomainSharedModule))]
public class ForumApplicationContractsModule : AbpModule
{
}
