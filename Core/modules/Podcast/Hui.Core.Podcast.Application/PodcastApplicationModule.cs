using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Podcast;

[DependsOn(typeof(PodcastDomainModule), typeof(PodcastApplicationContractsModule), typeof(StorageApplicationModule), typeof(HuiCoreSystemDomainModule))]
public class PodcastApplicationModule : AbpModule
{
}
