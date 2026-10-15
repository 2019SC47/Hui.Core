using System.Net;
using System.Reflection;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Hui.Core.AI;
using Hui.Core.AI.Controllers;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Volo.Abp;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Modularity;

var checks = 0;
var originalKey = Environment.GetEnvironmentVariable("ASTER_AI_DEEPSEEK_API_KEY");
try
{
    Environment.SetEnvironmentVariable("ASTER_AI_DEEPSEEK_API_KEY", null);
    using var gate = new AiRequestGate();
    var handler = new StubHandler();
    var options = new AiOptions();
    var service = new AiChatService(new StubFactory(handler), Options.Create(options), gate, NullLogger<AiChatService>.Instance);
    void Check(bool passed, string name)
    {
        if (!passed) throw new Exception(name);
        checks++;
    }
    AiChatInput Input() => new() { Messages = [new() { Content = "你好" }] };
    async Task RejectAsync(AiChatInput input, string expected)
    {
        var before = handler.Calls;
        try { await service.ChatAsync(input); throw new Exception("Expected rejection: " + expected); }
        catch (UserFriendlyException exception) { Check(exception.Message.Contains(expected), expected); }
        Check(handler.Calls == before, "Rejected request must not reach provider");
    }
    Check((await service.GetModelsAsync()).Count == 3, "Model catalogue");
    Check(!(await service.GetModelsAsync())[2].Enabled, "External disabled by default");
    handler.Body = "{\"models\":[{\"name\":\"qwen3:8b\"}]}";
    var states = await service.GetModelStatesAsync();
    Check(states[0].Available == true && states[1].Available == false && !states[2].Enabled && states[2].Available == false, "Model state distinguishes downloaded local and disabled external");
    handler.Status = HttpStatusCode.ServiceUnavailable;
    Check((await service.GetModelStatesAsync()).Where(x => !x.IsExternal).All(x => x.Available == false && x.Reason != null), "Offline runtime returns safe unavailable state");
    handler.Status = HttpStatusCode.OK;
    handler.Body = "invalid directory";
    Check((await service.GetModelStatesAsync())[0].Available == false, "Malformed directory does not advertise availability");
    var unknown = Input(); unknown.ModelCode = "unknown";
    await RejectAsync(unknown, "不存在");
    var invalidRole = Input(); invalidRole.Messages[0].Role = "system";
    await RejectAsync(invalidRole, "格式");
    var invalidLast = Input(); invalidLast.Messages[0].Role = "assistant";
    await RejectAsync(invalidLast, "格式");
    var large = Input(); large.Messages[0].Content = new string('中', 6001);
    await RejectAsync(large, "长度");
    var restricted = Input(); restricted.DataLevel = "RESTRICTED";
    await RejectAsync(restricted, "数据等级");
    var external = Input(); external.ModelCode = "external.deepseek";
    await RejectAsync(external, "停用");
    options.DeepSeekEnabled = true;
    await RejectAsync(external, "停用");
    Environment.SetEnvironmentVariable("ASTER_AI_DEEPSEEK_API_KEY", "fake-test-key");
    Check((await service.GetModelsAsync())[2].Enabled && (await service.GetModelStatesAsync())[2].Available == null, "Enabled external with configured key remains unverified");
    external.AllowExternalProcessing = true;
    await RejectAsync(external, "数据等级");
    external.DataLevel = "PUBLIC"; external.AllowExternalProcessing = false;
    await RejectAsync(external, "同意");
    handler.Body = "{\"message\":{\"content\":\"你\"},\"done\":false}\n{\"message\":{\"content\":\"好\"},\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":8,\"eval_count\":2}\n";
    var result = await service.ChatAsync(Input());
    Check(result.Content == "你好" && result.InputTokens == 8 && result.OutputTokens == 2, "Ollama content and usage");
    Check(handler.Url == "http://127.0.0.1:11434/api/chat" && handler.Authorization == null, "Local endpoint has no external key");
    await service.GenerateAsync("general.fast", "合成测试人设", Input().Messages);
    using (var personaBody = JsonDocument.Parse(handler.Payload!))
    {
        Check(personaBody.RootElement.GetProperty("messages")[0].GetProperty("role").GetString() == "system"
            && personaBody.RootElement.GetProperty("messages")[0].GetProperty("content").GetString()!.Contains("合成测试人设"), "Persona uses trusted server system instruction");
    }
    var personaCalls = handler.Calls;
    try { await service.GenerateAsync("external.deepseek", "人设", Input().Messages); throw new Exception("Expected persona external rejection"); }
    catch (UserFriendlyException) { Check(handler.Calls == personaCalls, "Persona cannot send private messages to cloud"); }
    using (var payload = JsonDocument.Parse(handler.Payload!))
    {
        Check(payload.RootElement.GetProperty("model").GetString() == "qwen3:8b", "Fast route");
        Check(!payload.RootElement.GetProperty("think").GetBoolean(), "Bounded non-thinking request");
    }
    var smart = Input(); smart.ModelCode = "general.smart"; smart.JsonOutput = true;
    await service.ChatAsync(smart);
    using (var payload = JsonDocument.Parse(handler.Payload!))
        Check(payload.RootElement.GetProperty("model").GetString() == "qwen3:14b" && payload.RootElement.GetProperty("format").GetString() == "json", "Smart JSON route");
    external.AllowExternalProcessing = true; external.JsonOutput = true;
    handler.Body = ": keepalive\n\ndata: {\"choices\":[{\"delta\":{\"content\":\"回答\"},\"finish_reason\":null}],\"usage\":null}\n\ndata: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":9,\"completion_tokens\":3}}\n\ndata: [DONE]\n\n";
    result = await service.ChatAsync(external);
    Check(result.Content == "回答" && result.InputTokens == 9 && result.OutputTokens == 3, "DeepSeek SSE usage on last choice");
    Check(handler.Url == "https://api.deepseek.com/chat/completions" && handler.Authorization == "Bearer fake-test-key", "DeepSeek endpoint/key");
    using (var payload = JsonDocument.Parse(handler.Payload!))
        Check(payload.RootElement.GetProperty("response_format").GetProperty("type").GetString() == "json_object", "DeepSeek JSON request");
    handler.Body = "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":10,\"completion_tokens\":4}}\n\ndata: [DONE]\n";
    result = await service.ChatAsync(external);
    Check(result.InputTokens == 10 && result.OutputTokens == 4, "Usage-only SSE compatibility");
    handler.Status = HttpStatusCode.ServiceUnavailable;
    var beforeFailure = handler.Calls;
    try { await service.ChatAsync(Input()); throw new Exception("Expected HTTP failure"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("503"), "Provider HTTP failure"); }
    Check(handler.Calls == beforeFailure + 1 && handler.Url!.StartsWith("http://127."), "No automatic cloud fallback");
    handler.Status = HttpStatusCode.OK;
    handler.Body = "{bad-json}\n";
    try { await service.ChatAsync(Input()); throw new Exception("Expected invalid JSON"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("无效响应"), "Invalid JSON is sanitized"); }
    handler.Body = "{\"message\":{\"content\":\"partial\"},\"done\":false}\n";
    try { await service.ChatAsync(Input()); throw new Exception("Expected incomplete stream"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("中断"), "EOF without terminal is failure"); }
    handler.Body = "{\"message\":{\"content\":\"partial\"},\"done\":false}\n{bad-json}\n";
    var context = new DefaultHttpContext();
    context.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", Guid.NewGuid().ToString())], "test"));
    context.Response.Body = new MemoryStream();
    var controller = new AiChatController(service, new AiExecutionContextAccessor()) { ControllerContext = new ControllerContext { HttpContext = context } };
    await controller.StreamAsync(Input(), default);
    context.Response.Body.Position = 0;
    var events = await new StreamReader(context.Response.Body).ReadToEndAsync();
    Check(events.Contains("event: delta") && events.Contains("event: error") && !events.Contains("event: done"), "SSE failure after delta");
    Check(context.Response.ContentType!.StartsWith("text/event-stream"), "SSE content type");
    Check(typeof(AiChatController).GetCustomAttribute<AuthorizeAttribute>() != null, "Authentication required");
    Check(gate.Local.CurrentCount == 1 && gate.External.CurrentCount == 2, "Gates released after errors");
    handler.Body = "{\"message\":{\"content\":\"{}\"},\"done\":true,\"done_reason\":\"stop\"}\n";
    await service.GenerateAsync(new("general.fast", "TRUSTED-INSTRUCTION", "question", "{\"orderNo\":\"PO-TEST\"}"));
    using (var grounded = JsonDocument.Parse(handler.Payload!))
    {
        var messages = grounded.RootElement.GetProperty("messages");
        Check(messages[0].GetProperty("role").GetString() == "system" && messages[0].GetProperty("content").GetString()!.Contains("TRUSTED-INSTRUCTION"), "Trusted business instruction uses system role");
        using var submitted = JsonDocument.Parse(messages[1].GetProperty("content").GetString()!);
        Check(submitted.RootElement.GetProperty("source").GetProperty("orderNo").GetString() == "PO-TEST", "Business facts are separate untrusted message data");
        Check(grounded.RootElement.GetProperty("format").GetString() == "json" && handler.Url!.StartsWith("http://127."), "Business generation requests JSON only from local runtime");
    }
    var beforeGroundedRejection = handler.Calls;
    try { await service.GenerateAsync(new("external.deepseek", "instruction", "question", "{}")); throw new Exception("Expected local-only rejection"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("受控本地"), "Grounded entry rejects enabled DeepSeek"); }
    try { await service.GenerateAsync(new("general.fast", "instruction", "question", new string('x', 6001))); throw new Exception("Expected context rejection"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("上下文"), "Grounded context bounded before parsing or provider call"); }
    Check(handler.Calls == beforeGroundedRejection, "Rejected business context never calls provider");
    await gate.Local.WaitAsync();
    await RejectAsync(Input(), "繁忙");
    gate.Local.Release();
    using var cancellation = new CancellationTokenSource();
    cancellation.Cancel();
    var callsBeforeCancel = handler.Calls;
    try { await service.ChatAsync(Input(), cancellation.Token); throw new Exception("Expected cancellation"); }
    catch (OperationCanceledException) { Check(handler.Calls == callsBeforeCancel, "Cancelled call does not reach provider"); }
    handler.DelayUntilCancelled = true;
    options.RequestTimeoutSeconds = 1;
    try { await service.ChatAsync(Input()); throw new Exception("Expected timeout"); }
    catch (UserFriendlyException exception) { Check(exception.Message.Contains("超时"), "Timeout is sanitized"); }
    Check(gate.Local.CurrentCount == 1, "Timeout releases gate");
    handler.DelayUntilCancelled = false;
    handler.Body = "{\"message\":{\"content\":\"真实HTTP管线\"},\"done\":true,\"prompt_eval_count\":5,\"eval_count\":2}\n";
    var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = [] });
    builder.WebHost.UseUrls("http://127.0.0.1:0");
    builder.Logging.ClearProviders();
    await builder.AddApplicationAsync<AiTestHostModule>();
    builder.Services.AddSingleton<IHttpClientFactory>(new StubFactory(handler));
    await using (var app = builder.Build())
    {
        await app.InitializeApplicationAsync();
        app.UseRouting();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();
        await app.StartAsync();
        var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        using var client = new HttpClient { BaseAddress = new Uri(address) };
        Check((await client.GetAsync("/api/v2/ai/models")).StatusCode == HttpStatusCode.Unauthorized, "HTTP pipeline rejects anonymous request");
        client.DefaultRequestHeaders.Add("X-Test-User", "test");
        using var modelResponse = await client.GetAsync("/api/v2/ai/models");
        Check(modelResponse.IsSuccessStatusCode, "ABP module resolves authenticated controller");
        using (var models = JsonDocument.Parse(await modelResponse.Content.ReadAsStringAsync()))
            Check(models.RootElement.GetProperty("success").GetBoolean() && models.RootElement.GetProperty("data").GetArrayLength() == 3, "HTTP model envelope");
        using var chatResponse = await client.PostAsync("/api/v2/ai/chat", new StringContent(JsonSerializer.Serialize(Input(), new JsonSerializerOptions(JsonSerializerDefaults.Web)), Encoding.UTF8, "application/json"));
        Check(chatResponse.IsSuccessStatusCode, "HTTP chat response");
        using (var chat = JsonDocument.Parse(await chatResponse.Content.ReadAsStringAsync()))
            Check(chat.RootElement.GetProperty("data").GetProperty("content").GetString() == "真实HTTP管线", "HTTP provider response");
        using var streamResponse = await client.PostAsync("/api/v2/ai/chat:stream", new StringContent(JsonSerializer.Serialize(Input(), new JsonSerializerOptions(JsonSerializerDefaults.Web)), Encoding.UTF8, "application/json"));
        Check(streamResponse.Content.Headers.ContentType!.MediaType == "text/event-stream", "HTTP SSE response type");
        Check((await streamResponse.Content.ReadAsStringAsync()).Contains("event: done"), "HTTP SSE completion");
        await app.StopAsync();
    }
    if (args.Contains("--local") || args.Contains("--smart"))
    {
        using var realFactory = new RealFactory();
        using var realGate = new AiRequestGate();
        var realService = new AiChatService(realFactory, Options.Create(new AiOptions()), realGate, NullLogger<AiChatService>.Instance);
        var modelCodes = new List<string>();
        if (args.Contains("--local")) modelCodes.Add("general.fast");
        if (args.Contains("--smart")) modelCodes.Add("general.smart");
        foreach (var modelCode in modelCodes)
        {
            var realResult = await realService.ChatAsync(new AiChatInput { ModelCode = modelCode, Messages = [new() { Content = "请只回复PEMS" }], MaxOutputTokens = 24 });
            Check(realResult.Content.Contains("PEMS") && realResult.OutputTokens > 0, "Real Ollama through Core adapter");
            Console.WriteLine($"Local adapter {modelCode}: {realResult.DurationMs}ms, {realResult.OutputTokens} output tokens.");
            var realJson = await realService.ChatAsync(new AiChatInput { ModelCode = modelCode, Messages = [new() { Content = "请返回JSON对象，字段ready为true" }], JsonOutput = true, MaxOutputTokens = 40 });
            using var json = JsonDocument.Parse(realJson.Content);
            Check(json.RootElement.GetProperty("ready").GetBoolean(), "Real Ollama JSON through Core adapter");
        }
    }
    Console.WriteLine($"PASS: {checks} AI protocol and boundary checks; no real external calls.");
    return 0;
}
catch (Exception exception) { Console.Error.WriteLine(exception); return 1; }
finally { Environment.SetEnvironmentVariable("ASTER_AI_DEEPSEEK_API_KEY", originalKey); }

sealed class StubFactory(StubHandler handler) : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(handler, false) { Timeout = Timeout.InfiniteTimeSpan };
}

sealed class RealFactory : IHttpClientFactory, IDisposable
{
    private readonly HttpClient client = new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = Timeout.InfiniteTimeSpan };
    public HttpClient CreateClient(string name) => client;
    public void Dispose() => client.Dispose();
}

[DependsOn(typeof(AiHttpApiModule), typeof(AbpAspNetCoreMvcModule))]
public sealed class AiTestHostModule : AbpModule
{
    public override void ConfigureServices(ServiceConfigurationContext context)
    {
        context.Services.AddControllers().AddApplicationPart(typeof(AiChatController).Assembly);
        context.Services.AddAuthorization();
        context.Services.AddAuthentication("test").AddScheme<AuthenticationSchemeOptions, TestAuthenticationHandler>("test", _ => { });
    }
}

sealed class TestAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, System.Text.Encodings.Web.UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync() => Task.FromResult(
        Request.Headers.ContainsKey("X-Test-User")
            ? AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", Guid.NewGuid().ToString())], "test")), "test"))
            : AuthenticateResult.NoResult());
}
sealed class StubHandler : HttpMessageHandler
{
    public string Body { get; set; } = "";
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;
    public int Calls { get; private set; }
    public string? Url { get; private set; }
    public string? Authorization { get; private set; }
    public string? Payload { get; private set; }
    public bool DelayUntilCancelled { get; set; }
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Calls++;
        Url = request.RequestUri!.AbsoluteUri;
        Authorization = request.Headers.Authorization?.ToString();
        Payload = request.Content == null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        if (DelayUntilCancelled) await Task.Delay(Timeout.Infinite, cancellationToken);
        return new(Status) { Content = new StringContent(Body, Encoding.UTF8) };
    }
}
