using Volo.Abp.Modularity;

namespace Hui.Core.ERP;

[DependsOn(typeof(ErpDomainModule), typeof(ErpApplicationContractsModule))]
public class ErpApplicationModule : AbpModule;
