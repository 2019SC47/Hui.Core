using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Feedback.Admin;

[DependsOn(
    typeof(FeedbackDomainSharedModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class FeedbackAdminApplicationContractsModule : AbpModule
{
}
