using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.Feedback;

[DependsOn(
    typeof(FeedbackApplicationContractsModule),
    typeof(FeedbackDomainModule),
    typeof(HuiCoreSystemApplicationModule),
    typeof(StorageApplicationModule),
    typeof(AbpDddApplicationModule)
)]
public class FeedbackApplicationModule : AbpModule
{
}
