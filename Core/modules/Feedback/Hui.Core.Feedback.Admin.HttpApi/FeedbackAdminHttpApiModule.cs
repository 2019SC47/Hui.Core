using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

namespace Hui.Core.Feedback.Admin;

[DependsOn(
    typeof(AbpAspNetCoreMvcModule),
    typeof(FeedbackAdminApplicationModule)
)]
public class FeedbackAdminHttpApiModule : AbpModule
{
}
