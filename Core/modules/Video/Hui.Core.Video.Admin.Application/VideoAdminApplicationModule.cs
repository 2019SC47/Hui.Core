using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Video.Admin;

[DependsOn(typeof(VideoDomainModule), typeof(VideoAdminApplicationContractsModule), typeof(StorageApplicationModule), typeof(HuiCoreSystemDomainModule))]
public class VideoAdminApplicationModule : AbpModule
{
}
