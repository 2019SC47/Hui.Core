using Volo.Abp.Modularity;

namespace Hui.Core.Member.Admin;

[DependsOn(typeof(MemberAdminApplicationModule))]
public class MemberAdminHttpApiModule : AbpModule
{
}
