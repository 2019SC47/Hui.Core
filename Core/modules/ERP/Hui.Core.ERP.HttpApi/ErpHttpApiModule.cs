using Volo.Abp.Modularity;

namespace Hui.Core.ERP;

[DependsOn(typeof(ErpApplicationModule))]
public class ErpHttpApiModule : AbpModule;
