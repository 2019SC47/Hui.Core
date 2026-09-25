using Volo.Abp.Modularity;

namespace Hui.Core.Storage;

[DependsOn(typeof(StorageDomainModule), typeof(StorageApplicationContractsModule))]
public class StorageApplicationModule : AbpModule
{
}
