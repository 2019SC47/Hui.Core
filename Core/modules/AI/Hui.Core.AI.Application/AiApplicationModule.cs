using Microsoft.Extensions.DependencyInjection;
using Volo.Abp.Application;
using Volo.Abp.Modularity;

namespace Hui.Core.AI;

[DependsOn(typeof(AbpDddApplicationModule), typeof(AiApplicationContractsModule), typeof(AiDomainModule))]
public class AiApplicationModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        context.Services.AddOptions<AiOptions>()
            .Bind(context.Services.GetConfiguration().GetSection(AiOptions.SectionName))
            .Validate(options => Uri.TryCreate(options.OllamaBaseUrl, UriKind.Absolute, out var uri)
                && uri.Scheme is "http" or "https" && string.IsNullOrEmpty(uri.UserInfo), "AI Ollama URL must be an absolute HTTP URL.")
            .Validate(options => options.RequestTimeoutSeconds is >= 10 and <= 600
                && options.ContextLength is >= 2048 and <= 32768
                && options.MaxInputCharacters is >= 100 and <= 12000, "AI limits are outside supported bounds.")
            .ValidateOnStart();
        context.Services.AddHttpClient("aster-ai", client => client.Timeout = Timeout.InfiniteTimeSpan)
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        context.Services.AddSingleton<IAiExecutionContextAccessor, AiExecutionContextAccessor>();
        context.Services.AddTransient<IAiSecretProtector, AiSecretProtector>();

        context.Services.AddTransient<IAiTelemetryRecorder, AiTelemetryRecorder>();
        context.Services.AddTransient<AiRuntimeCatalog>();
    }
}
