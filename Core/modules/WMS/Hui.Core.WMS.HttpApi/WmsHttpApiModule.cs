using Volo.Abp.Modularity;

namespace Hui.Core.WMS;

[DependsOn(typeof(WmsApplicationModule))]
public class WmsHttpApiModule : AbpModule;
