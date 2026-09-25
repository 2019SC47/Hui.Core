using Volo.Abp.Modularity;

namespace Hui.Core.Member;

[DependsOn(typeof(MemberDomainModule), typeof(MemberApplicationContractsModule))]
public class MemberApplicationModule : AbpModule
{
}
