using Volo.Abp.Modularity;

namespace Hui.Core.Feedback;

[DependsOn(typeof(FeedbackDomainSharedModule))]
public class FeedbackDomainModule : AbpModule
{
}
