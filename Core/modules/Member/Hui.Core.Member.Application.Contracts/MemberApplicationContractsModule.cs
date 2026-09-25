using Volo.Abp.Modularity;

namespace Hui.Core.Member;

[DependsOn(typeof(MemberDomainSharedModule))]
public class MemberApplicationContractsModule : AbpModule
{
}
