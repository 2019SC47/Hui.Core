using Hui.Core.Storage;
using Hui.Core.System;
using Volo.Abp.Modularity;

namespace Hui.Core.Podcast.Admin;

[DependsOn(typeof(PodcastDomainModule), typeof(PodcastAdminApplicationContractsModule), typeof(StorageDomainModule), typeof(HuiCoreSystemDomainModule))]
public class PodcastAdminApplicationModule : AbpModule
{
}
