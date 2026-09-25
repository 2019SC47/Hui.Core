using Hui.Core.Domain;
using Hui.Core.Caching;
using Hui.Core.Infrastructure.Caching;
using Hui.Core.Infrastructure.Data;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SqlSugar;
using StackExchange.Redis;
using Volo.Abp.Modularity;

namespace Hui.Core.Infrastructure;

[DependsOn(typeof(HuiCoreDomainModule))]
public class HuiCoreInfrastructureModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();

        context.Services.Configure<CacheOptions>(configuration.GetSection(CacheOptions.SectionName));
        context.Services.Configure<DatabaseOptions>(configuration.GetSection(DatabaseOptions.SectionName));
        context.Services.AddMemoryCache();

        var databaseOptions = configuration
            .GetSection(DatabaseOptions.SectionName)
            .Get<DatabaseOptions>() ?? new DatabaseOptions();

        context.Services.AddScoped<ISqlSugarClient>(_ => new SqlSugarClient(new ConnectionConfig
        {
            ConnectionString = databaseOptions.ConnectionString,
            DbType = DbType.PostgreSQL,
            IsAutoCloseConnection = true
        }));
        context.Services.AddScoped<IHuiUnitOfWork, HuiUnitOfWork>();

        var cacheOptions = configuration
            .GetSection(CacheOptions.SectionName)
            .Get<CacheOptions>() ?? new CacheOptions();

        if (cacheOptions.Provider.Equals("Redis", StringComparison.OrdinalIgnoreCase))
        {
            context.Services.AddSingleton<IConnectionMultiplexer>(
                _ => ConnectionMultiplexer.Connect(cacheOptions.Redis.ConnectionString));
            context.Services.AddSingleton<ICache, RedisCacheProvider>();
        }
        else
        {
            context.Services.AddSingleton<ICache, MemoryCacheProvider>();
        }
    }
}

