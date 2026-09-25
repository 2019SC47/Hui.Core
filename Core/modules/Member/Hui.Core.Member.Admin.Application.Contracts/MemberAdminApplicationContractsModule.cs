using Volo.Abp.Modularity;

namespace Hui.Core.Member.Admin;

[DependsOn(typeof(MemberDomainSharedModule))]
public class MemberAdminApplicationContractsModule : AbpModule
{
}
