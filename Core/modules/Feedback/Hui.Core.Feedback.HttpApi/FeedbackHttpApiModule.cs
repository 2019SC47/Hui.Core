using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Feedback;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(FeedbackApplicationModule)
)]
public class FeedbackHttpApiModule : AbpModule
{
}
