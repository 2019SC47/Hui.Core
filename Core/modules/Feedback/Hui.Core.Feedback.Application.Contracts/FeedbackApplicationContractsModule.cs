using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Feedback;

[DependsOn(
    typeof(FeedbackDomainSharedModule),
    typeof(AbpDddApplicationContractsModule)
)]
public class FeedbackApplicationContractsModule : AbpModule
{
}
