using Volo.Abp.Modularity;

namespace Hui.Core.Member;

[DependsOn(typeof(MemberApplicationModule))]
public class MemberHttpApiModule : AbpModule
{
}
