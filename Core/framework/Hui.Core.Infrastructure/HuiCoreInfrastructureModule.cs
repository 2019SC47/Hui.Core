using System.Diagnostics;
using Hui.Core.Domain;
using Hui.Core.Caching;
using Hui.Core.Infrastructure.Caching;
using Hui.Core.Infrastructure.Data;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Infrastructure.Diagnostics;
using Hui.Core.Infrastructure.HealthChecks;
using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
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

        context.Services.AddOptions<CacheOptions>()
            .Bind(configuration.GetSection(CacheOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.Provider), "Cache provider is required.")
            .ValidateOnStart();

        context.Services.AddOptions<DatabaseOptions>()
            .Bind(configuration.GetSection(DatabaseOptions.SectionName))
            .Validate(options => !string.IsNullOrWhiteSpace(options.ConnectionString), "Database connection string is required.")
            .Validate(options => options.SlowSqlMilliseconds > 0, "SlowSqlMilliseconds must be greater than 0.")
            .ValidateOnStart();

        context.Services.AddMemoryCache();
        context.Services.AddHttpClient();

        var databaseOptions = configuration
            .GetSection(DatabaseOptions.SectionName)
            .Get<DatabaseOptions>() ?? new DatabaseOptions();

        // PEMS 的 PostgreSQL 时间列按 UTC 瞬时值处理；禁用 SqlSugar 为 Npgsql 打开的旧时间行为，避免 UtcNow 被按本地墙钟再次换算。
        StaticConfig.AppContext_ConvertInfinityDateTime = true;
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", false);
        AppContext.SetSwitch("Npgsql.DisableDateTimeInfinityConversions", false);

        context.Services.AddScoped<ISqlSugarClient>(serviceProvider =>
        {
            var client = new SqlSugarClient(new ConnectionConfig
            {
                ConnectionString = databaseOptions.ConnectionString,
                DbType = DbType.PostgreSQL,
                IsAutoCloseConnection = true
            });

            var logger = serviceProvider
                .GetRequiredService<ILoggerFactory>()
                .CreateLogger(CoreLogCategories.Sql);

            client.Aop.OnExecutingChangeSql = (sql, parameters) =>
            {
                foreach (var parameter in parameters)
                {
                    if (parameter.Value is not DateTime value) continue;
                    parameter.Value = value.Kind switch
                    {
                        DateTimeKind.Utc => value,
                        DateTimeKind.Local => value.ToUniversalTime(),
                        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
                    };
                }
                return JsonbWriteCaster.Rewrite(sql, parameters);
            };

            client.Aop.OnLogExecuted = (sql, parameters) =>
            {
                var elapsed = client.Ado.SqlExecutionTime.TotalMilliseconds;
                var slow = elapsed >= databaseOptions.SlowSqlMilliseconds;
                if (!databaseOptions.EnableSqlLog && !slow)
                {
                    return;
                }

                var sqlText = UtilMethods.GetSqlString(DbType.PostgreSQL, sql, parameters);
                var traceId = Activity.Current?.TraceId.ToString() ?? "-";
                if (slow)
                {
                    logger.LogWarning(
                        "[SQL][SLOW] {Elapsed:0.0} ms TraceId={TraceId} {Sql}",
                        elapsed,
                        traceId,
                        sqlText);
                    return;
                }

                logger.LogInformation(
                    "[SQL] {Elapsed:0.0} ms TraceId={TraceId} {Sql}",
                    elapsed,
                    traceId,
                    sqlText);
            };

            return client;
        });
        context.Services.AddScoped<IUnitOfWork, Data.UnitOfWork.UnitOfWork>();

        var cacheOptions = configuration
            .GetSection(CacheOptions.SectionName)
            .Get<CacheOptions>() ?? new CacheOptions();

        var healthChecks = context.Services.AddHealthChecks()
            .AddCheck<PostgreSqlHealthCheck>("postgresql", tags: ["ready"]);

        if (cacheOptions.Provider.Equals("Redis", StringComparison.OrdinalIgnoreCase))
        {
            context.Services.AddSingleton<IConnectionMultiplexer>(
                _ => ConnectionMultiplexer.Connect(cacheOptions.Redis.ConnectionString));
            context.Services.AddSingleton<ICache, RedisCacheProvider>();
            healthChecks.AddCheck<RedisHealthCheck>("redis", tags: ["ready"]);
        }
        else
        {
            context.Services.AddSingleton<ICache, MemoryCacheProvider>();
        }
    }
}

