using Hui.Core.HttpApi;
using Hui.Core.AI;
using Hui.Core.AI.Admin;

using Hui.Core.HttpApi.Host.Diagnostics;
using Hui.Core.HttpApi.Host.Middleware;
using Hui.Core.HttpApi.Host.Responses;
using Hui.Core.Infrastructure;
using Hui.Core.Blog;
using Hui.Core.Blog.Admin;
using Hui.Core.Forum;
using Hui.Core.Forum.Admin;
using Hui.Core.Space;
using Hui.Core.Space.Admin;
using Hui.Core.Social;
using Hui.Core.Social.Admin;
using Hui.Core.Chat;
using Hui.Core.Chat.Admin;
using Hui.Core.Job.Admin;
using Hui.Core.Storage.Admin;
using Hui.Core.CloudDisk;
using Hui.Core.Member;
using Hui.Core.Member.Admin;
using Hui.Core.Game;
using Hui.Core.Game.Admin;
using Hui.Core.Video;
using Hui.Core.Video.Admin;
using Hui.Core.Podcast;
using Hui.Core.Poll;
using Hui.Core.Circle;
using Hui.Core.Topic;
using Hui.Core.Mall;
using Hui.Core.Mall.Admin;
using Hui.Core.OA;
using Hui.Core.OA.Admin;
using Hui.Core.School;
using Hui.Core.School.Admin;
using Hui.Core.ERP;
using Hui.Core.ERP.Admin;
using Hui.Core.Podcast.Admin;
using Hui.Core.Recommend;
using Hui.Core.Search;
using Hui.Core.Workflow;
using Hui.Core.Workflow.Admin;
using Hui.Core.Feedback;
using Hui.Core.Feedback.Admin;
using Hui.Core.Literature;
using Hui.Core.Literature.Admin;
using Hui.Core.CreativeAsset;
using Hui.Core.CreativeAsset.Admin;
using Hui.Core.Partner;
using Hui.Core.Partner.Admin;
using Hui.Core.CRM.Admin;
using Hui.Core.QMS.Admin;
using Hui.Core.WMS;
using Hui.Core.WMS.Admin;
using Hui.Core.SRM.Partner;
using Hui.Core.SRM.Admin;
using Hui.Core.HRM;
using Hui.Core.HRM.Admin;
using Hui.Core.MES;
using Hui.Core.MES.Admin;
using Hui.Core.TMS.Admin;
using Hui.Core.ServiceDesk;
using Hui.Core.ServiceDesk.Admin;
using Hui.Core.Document;
using Hui.Core.Drawing.Admin;
using Hui.Core.System;
using Hui.Core.System.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc.AntiForgery;
using Volo.Abp.Autofac;
using Volo.Abp.Modularity;
using Volo.Abp.Swashbuckle;
using Volo.Abp.Timing;

namespace Hui.Core.HttpApi.Host;

[DependsOn(
    typeof(AiAdminHttpApiModule),
    typeof(AiHttpApiModule),
    typeof(AbpAspNetCoreMvcModule),
    typeof(AbpAutofacModule),
    typeof(AbpSwashbuckleModule),
    typeof(HuiCoreInfrastructureModule),
    typeof(HuiCoreSystemHttpApiModule),
    typeof(BlogHttpApiModule),
    typeof(BlogAdminHttpApiModule),
    typeof(ForumHttpApiModule),
    typeof(ForumAdminHttpApiModule),
    typeof(SpaceHttpApiModule),
    typeof(SpaceAdminHttpApiModule),
    typeof(SocialHttpApiModule),
    typeof(SocialAdminHttpApiModule),
    typeof(ChatHttpApiModule),
    typeof(ChatAdminHttpApiModule),
    typeof(JobAdminHttpApiModule),
    typeof(StorageAdminHttpApiModule),
    typeof(CloudDiskHttpApiModule),
    typeof(MemberHttpApiModule),
    typeof(MemberAdminHttpApiModule),
    typeof(GameHttpApiModule),
    typeof(GameAdminHttpApiModule),
    typeof(VideoHttpApiModule),
    typeof(VideoAdminHttpApiModule),
    typeof(PodcastHttpApiModule),
    typeof(PollHttpApiModule),
    typeof(CircleHttpApiModule),
    typeof(TopicHttpApiModule),
    typeof(MallHttpApiModule),
    typeof(MallAdminHttpApiModule),
    typeof(OaHttpApiModule),
    typeof(OaAdminHttpApiModule),
    typeof(SchoolHttpApiModule),
    typeof(SchoolAdminHttpApiModule),
    typeof(ErpHttpApiModule),
    typeof(ErpAdminHttpApiModule),
    typeof(PodcastAdminHttpApiModule),
    typeof(RecommendHttpApiModule),
    typeof(SearchHttpApiModule),
    typeof(WorkflowHttpApiModule),
    typeof(WorkflowAdminHttpApiModule),
    typeof(FeedbackHttpApiModule),
    typeof(FeedbackAdminHttpApiModule),
    typeof(LiteratureHttpApiModule),
    typeof(LiteratureAdminHttpApiModule),
    typeof(CreativeAssetHttpApiModule),
    typeof(CreativeAssetAdminHttpApiModule),
    typeof(CreativeAssetApplicationModule),
    typeof(CreativeAssetAdminApplicationModule),
    typeof(PartnerHttpApiModule),
    typeof(PartnerAdminHttpApiModule),
    typeof(PartnerApplicationModule),
    typeof(PartnerAdminApplicationModule),
    typeof(CrmAdminHttpApiModule),
    typeof(CrmAdminApplicationModule),
    typeof(QmsAdminHttpApiModule),
    typeof(QmsAdminApplicationModule),
    typeof(WmsHttpApiModule),
    typeof(WmsApplicationModule),
    typeof(WmsAdminHttpApiModule),
    typeof(WmsAdminApplicationModule),
    typeof(SrmHttpApiModule),
    typeof(SrmApplicationModule),
    typeof(SrmAdminHttpApiModule),
    typeof(SrmAdminApplicationModule),
    typeof(HrmHttpApiModule),
    typeof(HrmApplicationModule),
    typeof(HrmAdminHttpApiModule),
    typeof(HrmAdminApplicationModule),
    typeof(MesHttpApiModule),
    typeof(MesApplicationModule),
    typeof(MesAdminHttpApiModule),
    typeof(MesAdminApplicationModule),
    typeof(TmsAdminHttpApiModule),
    typeof(TmsAdminApplicationModule),
    typeof(ServiceDeskHttpApiModule),
    typeof(ServiceDeskApplicationModule),
    typeof(ServiceDeskAdminHttpApiModule),
    typeof(ServiceDeskAdminApplicationModule),
    typeof(DocumentHttpApiModule),
    typeof(DocumentApplicationModule),
    typeof(DrawingAdminHttpApiModule),
    typeof(DrawingAdminApplicationModule)
)]
public class HuiCoreHttpApiHostModule : AbpModule
{
    private const string CorsPolicyName = "Default";

    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        var configuration = context.Services.GetConfiguration();
        var origins = configuration
            .GetSection("Cors:Origins")
            .GetChildren()
            .Select(x => x.Value)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Cast<string>()
            .ToArray();

        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();

        context.Services.AddAbpSwaggerGen();
        context.Services.AddHealthChecks();
        context.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = "Account"
                };
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        if (!string.IsNullOrWhiteSpace(accessToken) &&
                            context.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                        {
                            context.Token = accessToken;
                        }
                        return Task.CompletedTask;
                    },
                    OnChallenge = async context =>
                    {
                        var path = context.HttpContext.Request.Path;
                        if (context.Response.HasStarted ||
                            (!path.StartsWithSegments("/api/v1", StringComparison.OrdinalIgnoreCase) &&
                             !path.StartsWithSegments("/api/v2", StringComparison.OrdinalIgnoreCase)))
                        {
                            return;
                        }

                        context.HandleResponse();
                        var expired = context.AuthenticateFailure is SecurityTokenExpiredException;
                        await ApiResponseWriter.WriteErrorAsync(
                            context.HttpContext,
                            StatusCodes.Status401Unauthorized,
                            expired ? ApiResponseCodes.LoginExpired : ApiResponseCodes.Unauthorized,
                            expired ? "登录已失效，请重新登录。" : "未登录或登录凭证无效。");
                    },
                    OnForbidden = context =>
                    {
                        var path = context.HttpContext.Request.Path;
                        if (!path.StartsWithSegments("/api/v1", StringComparison.OrdinalIgnoreCase) &&
                            !path.StartsWithSegments("/api/v2", StringComparison.OrdinalIgnoreCase))
                        {
                            return Task.CompletedTask;
                        }

                        return ApiResponseWriter.WriteErrorAsync(
                            context.HttpContext,
                            StatusCodes.Status403Forbidden,
                            ApiResponseCodes.Forbidden,
                            "无权限执行该操作。");
                    }
                };
            });
        context.Services.AddAuthorization();
        Configure<AbpAntiForgeryOptions>(options =>
        {
            options.AutoValidate = false;
        });
        Configure<AbpClockOptions>(options =>
        {
            options.Kind = DateTimeKind.Utc;
        });
        // ApiController 默认的模型校验 400 是 problem+json，与统一响应包络不一致，这里收口为 ApiResponse。
        context.Services.Configure<ApiBehaviorOptions>(options =>
        {
            options.InvalidModelStateResponseFactory = _ => new BadRequestObjectResult(
                ApiResponse<object?>.Fail(
                    ApiResponseWriter.GetDefaultMessage(StatusCodes.Status400BadRequest),
                    ApiResponseCodes.InvalidArgument));
        });
        // Application / Domain 的 UserFriendlyException 收口到统一包络，替代 ABP 的 error JSON 形状。
        context.Services.Configure<MvcOptions>(options =>
        {
            options.Filters.Add<BusinessExceptionEnvelopeFilter>();
        });
        context.Services.AddCors(options =>
        {
            options.AddPolicy(CorsPolicyName, policy =>
            {
                if (origins.Length > 0)
                {
                    policy.WithOrigins(origins)
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials()
                        .WithExposedHeaders("X-Trace-Id", "Content-Disposition", "Retry-After");
                }
            });
        });
    }

    public override void OnApplicationInitialization(ApplicationInitializationContext context)
    {
        var app = context.GetApplicationBuilder();
        var environment = context.GetEnvironment();

        if (environment.IsDevelopment())
        {
            app.UseDeveloperExceptionPage();
            app.UseSwagger();
            app.UseAbpSwaggerUI();
        }

        app.UseForwardedHeaders(new ForwardedHeadersOptions
        {
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
        });

        var seedAssetsPath = Path.Combine(AppContext.BaseDirectory, "seed-assets");
        if (Directory.Exists(seedAssetsPath))
        {
            var seedAssetsProvider = new PhysicalFileProvider(seedAssetsPath);
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = seedAssetsProvider,
                RequestPath = "/seed-assets"
            });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = seedAssetsProvider,
                RequestPath = "/api/v1/seed-assets"
            });
        }

        app.UseMiddleware<GlobalExceptionMiddleware>();
        app.UseMiddleware<TraceIdMiddleware>();
        app.UseMiddleware<ApiRequestLoggingMiddleware>();
        app.UseStatusCodePages(async statusCodeContext =>
        {
            var httpContext = statusCodeContext.HttpContext;
            if (!httpContext.Request.Path.StartsWithSegments("/api/v1", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            var statusCode = httpContext.Response.StatusCode;
            var code = statusCode == StatusCodes.Status413PayloadTooLarge &&
                       httpContext.Request.Path.StartsWithSegments("/api/v1/storage", StringComparison.OrdinalIgnoreCase)
                ? ApiResponseCodes.StorageTooLarge
                : ApiResponseWriter.GetCode(statusCode);
            await ApiResponseWriter.WriteErrorAsync(
                httpContext,
                statusCode,
                code,
                ApiResponseWriter.GetDefaultMessage(statusCode));
        });
        app.UseMiddleware<OperationLogMiddleware>();
        app.UseRouting();
        app.UseMiddleware<AuthRateLimitMiddleware>();
        app.UseCors(CorsPolicyName);
        app.UseAuthentication();
        app.UseMiddleware<BlacklistMiddleware>();
        app.UseMiddleware<InternalPlatformMiddleware>();
        app.UseMiddleware<AdminPermissionMiddleware>();
        app.UseAuthorization();
        app.UseConfiguredEndpoints(options =>
        {
            options.MapHub<ChatHub>("/hubs/chat");
            options.MapHub<DashboardHub>("/hubs/dashboard");
            options.MapHealthChecks("/health/live", new HealthCheckOptions
            {
                Predicate = _ => false
            });
            options.MapHealthChecks("/health/ready", new HealthCheckOptions
            {
                Predicate = registration => registration.Tags.Contains("ready")
            });
        });
    }

    public override async Task OnPostApplicationInitializationAsync(ApplicationInitializationContext context)
    {
        await StartupDiagnostics.LogAsync(context.ServiceProvider);
    }
}
