using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Member.Admin;

[DependsOn(typeof(MemberDomainModule), typeof(MemberAdminApplicationContractsModule), typeof(HuiCoreSystemDomainModule))]
public class MemberAdminApplicationModule : AbpModule
{
}
