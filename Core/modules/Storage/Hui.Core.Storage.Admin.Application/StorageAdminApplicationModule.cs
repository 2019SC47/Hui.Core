using Volo.Abp.Modularity;

namespace Hui.Core.Storage.Admin;

[DependsOn(typeof(StorageApplicationModule), typeof(StorageAdminApplicationContractsModule))]
public class StorageAdminApplicationModule : AbpModule
{
}
