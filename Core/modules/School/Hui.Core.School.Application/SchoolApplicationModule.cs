using Volo.Abp.Modularity;

namespace Hui.Core.School;

[DependsOn(typeof(SchoolDomainModule), typeof(SchoolApplicationContractsModule))]
public class SchoolApplicationModule : AbpModule;

