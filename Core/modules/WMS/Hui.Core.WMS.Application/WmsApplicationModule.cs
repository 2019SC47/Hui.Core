using Volo.Abp.Modularity;

namespace Hui.Core.WMS;

[DependsOn(typeof(WmsDomainModule), typeof(WmsApplicationContractsModule))]
public class WmsApplicationModule : AbpModule;
