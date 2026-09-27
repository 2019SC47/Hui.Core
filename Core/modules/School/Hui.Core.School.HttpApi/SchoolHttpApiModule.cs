using Volo.Abp.Modularity;

namespace Hui.Core.School;

[DependsOn(typeof(SchoolApplicationModule))]
public class SchoolHttpApiModule : AbpModule;

