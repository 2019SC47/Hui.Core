using Hui.Core.Storage;
using Hui.Core.System;
using Hui.Core.Topic;
using Volo.Abp.Modularity;

namespace Hui.Core.Video.Admin;

[DependsOn(
    typeof(VideoDomainModule),
    typeof(VideoAdminApplicationContractsModule),
    typeof(StorageApplicationModule),
    typeof(HuiCoreSystemDomainModule),
    typeof(TopicApplicationContractsModule))]
public class VideoAdminApplicationModule : AbpModule
{
}
