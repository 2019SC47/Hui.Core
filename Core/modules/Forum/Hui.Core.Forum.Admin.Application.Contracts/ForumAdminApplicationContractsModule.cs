using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Forum.Admin;

[DependsOn(typeof(AbpDddApplicationContractsModule), typeof(ForumDomainSharedModule))]
public class ForumAdminApplicationContractsModule : AbpModule
{
}
