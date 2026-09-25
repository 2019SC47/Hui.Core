using Volo.Abp.Modularity;

namespace Hui.Core.Storage.Admin;

[DependsOn(typeof(StorageApplicationContractsModule))]
public class StorageAdminApplicationContractsModule : AbpModule
{
}
