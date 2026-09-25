using Volo.Abp.Modularity;

namespace Hui.Core.Storage;

[DependsOn(typeof(StorageDomainSharedModule))]
public class StorageApplicationContractsModule : AbpModule
{
}
