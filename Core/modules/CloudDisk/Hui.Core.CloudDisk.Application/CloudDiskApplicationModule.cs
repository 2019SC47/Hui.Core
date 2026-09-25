using Volo.Abp.Modularity;
using Hui.Core.Storage;
using Hui.Core.Member;
using Hui.Core.System;

namespace Hui.Core.CloudDisk;

[DependsOn(typeof(CloudDiskDomainModule), typeof(CloudDiskApplicationContractsModule), typeof(StorageApplicationModule), typeof(MemberDomainModule), typeof(HuiCoreSystemApplicationModule))]
public class CloudDiskApplicationModule : AbpModule
{
}
