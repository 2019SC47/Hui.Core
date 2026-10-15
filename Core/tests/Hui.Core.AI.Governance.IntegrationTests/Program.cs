using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Hui.Core.AI;
using Hui.Core.AI.Controllers;
using Hui.Core.AI.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using SqlSugar;
using Volo.Abp;

NpgsqlConnection? admin = null;
string? schema = null;
var checks = 0;
var originalSecretKey = Environment.GetEnvironmentVariable("ASTER_AI_SECRET_KEY");
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_AI_GOVERNANCE_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }

    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;

    schema = "ai_governance_test_" + Guid.NewGuid().ToString("N");
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await using (var create = new NpgsqlCommand($"create schema {schema}", admin)) await create.ExecuteNonQueryAsync();

    settings.SearchPath = schema;
    var migrationSql = string.Join("\n", await Task.WhenAll(new[]
    {
        "001_system_base.sql", "002_auth.sql", "011_internal_org_employee.sql",
        "123_ai_platform_governance.sql", "125_ai_assistant_workbench.sql"
    }.Select(name => File.ReadAllTextAsync(Path.Combine(Environment.CurrentDirectory, "Core", "sql", name)))));
    await using (var migrate = new NpgsqlCommand(migrationSql, new NpgsqlConnection(settings.ConnectionString)))
    {
        await migrate.Connection!.OpenAsync();
        await migrate.ExecuteNonQueryAsync();
    }
    using var db = new SqlSugarClient(new ConnectionConfig
    {
        ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL,
        IsAutoCloseConnection = true,
        InitKeyType = InitKeyType.Attribute
    });

    void Check(bool result, string name)
    {
        if (!result) throw new InvalidOperationException(name);
        checks++;
        Console.WriteLine("PASS " + name);
    }

    Environment.SetEnvironmentVariable("ASTER_AI_SECRET_KEY", "synthetic-governance-test-master-key");
    var protector = new AiSecretProtector();
    var encrypted = protector.Protect("SYNTHETIC-API-KEY");
    Check(encrypted.StartsWith("v1:") && !encrypted.Contains("SYNTHETIC-API-KEY"), "provider secret encrypted at rest");
    Check(protector.Unprotect(encrypted) == "SYNTHETIC-API-KEY", "provider secret decrypts with deployment master key");

    try
    {
        var cloud = AiProviderEndpointPolicy.ValidateSyntax("https://127.0.0.1:9443", "cloud");
        await AiProviderEndpointPolicy.ValidateRuntimeAsync(cloud, "cloud", default);
        throw new InvalidOperationException("Expected private cloud endpoint rejection");
    }
    catch (UserFriendlyException exception)
    {
        Check(exception.Message.Contains("私网") || exception.Message.Contains("本机"), "cloud provider rejects private endpoint");
    }

    var providerId = Guid.NewGuid();
    var fastId = Guid.NewGuid();
    var smartId = Guid.NewGuid();
    await db.Insertable(new AiProvider
    {
        Id = providerId, Code = "local-test", Name = "Local Test", ProviderType = "ollama",
        BaseUrl = "http://127.0.0.1:11434", Enabled = true,
        Config = new AiProviderRuntimeConfig { ChatPath = "api/chat", ModelsPath = "api/tags" },
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        new AiModel { Id = fastId, ProviderId = providerId, Code = "model.fast", RemoteModel = "model-A",
            DisplayName = "A", Capabilities = ["chat"], Config = new AiModelRuntimeConfig { Temperature = 0.1, TopP = 0.7 },
            ContextLength = 4096, DataLevelMax = "CONFIDENTIAL",
            Enabled = true, CreatedAt = DateTime.UtcNow },
        new AiModel { Id = smartId, ProviderId = providerId, Code = "model.smart", RemoteModel = "model-B",
            DisplayName = "B", Capabilities = ["chat"], Config = new AiModelRuntimeConfig { Temperature = 0.2, TopP = 0.8 },
            ContextLength = 4096, DataLevelMax = "CONFIDENTIAL",
            Enabled = true, CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await db.Insertable(new AiModelRoute
    {
        Id = Guid.NewGuid(), RouteCode = "general.dynamic", PrimaryModelCode = "model.fast",
        MaxDataLevel = "CONFIDENTIAL", Enabled = true, CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();

    var services = new ServiceCollection().AddSingleton<ISqlSugarClient>(db).BuildServiceProvider();
    var options = Options.Create(new AiOptions());
    var debugProviders = await db.Queryable<AiProvider>().ToListAsync();
    var debugModels = await db.Queryable<AiModel>().ToListAsync();
    var debugRoutes = await db.Queryable<AiModelRoute>().ToListAsync();
    Check(debugProviders.Count >= 3 && debugModels.Count >= 5 && debugRoutes.Count >= 4, "migration SQL and governance entities round-trip through jsonb");
    var catalog = new AiRuntimeCatalog(services, options, protector, new DiagnosticLogger<AiRuntimeCatalog>());
    var first = await catalog.ResolveAsync("general.dynamic");
    Check(first.RemoteModel == "model-A" && first.Provider == "local-test", "runtime resolves persisted provider model route");

    await db.Updateable<AiModelRoute>()
        .SetColumns(x => x.PrimaryModelCode == "model.smart")
        .Where(x => x.RouteCode == "general.dynamic")
        .ExecuteCommandAsync();
    var second = await catalog.ResolveAsync("general.dynamic");
    Check(second.RemoteModel == "model-B", "route change is visible on next resolution without restart");

    await db.Updateable<AiProvider>().SetColumns(x => x.Enabled == false).Where(x => x.Id == providerId).ExecuteCommandAsync();
    try
    {
        await catalog.ResolveAsync("general.dynamic");
        throw new InvalidOperationException("Expected disabled provider rejection");
    }
    catch (UserFriendlyException)
    {
        Check(true, "provider disable is effective without restart");
    }
    await db.Updateable<AiProvider>().SetColumns(x => x.Enabled == true).Where(x => x.Id == providerId).ExecuteCommandAsync();

    var handler = new StubHandler
    {
        Body = "{\"message\":{\"content\":\"dynamic-ok\"},\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":11,\"eval_count\":3}\n"
    };
    var accessor = new AiExecutionContextAccessor();
    var recorder = new AiTelemetryRecorder(services, NullLogger<AiTelemetryRecorder>.Instance);
    using var gate = new AiRequestGate();
    var runtime = new AiChatService(new StubFactory(handler), options, gate, NullLogger<AiChatService>.Instance, catalog, accessor, recorder);

    var requestId = Guid.NewGuid();
    var userId = Guid.NewGuid();
    using (accessor.Push(new AiExecutionContext(requestId, userId, null, "governance.test", "dynamic-route")))
    {
        var response = await runtime.ChatAsync(new AiChatInput
        {
            ModelCode = "general.dynamic",
            Messages = [new() { Content = "test" }],
            DataLevel = "INTERNAL"
        });
        Check(response.Content == "dynamic-ok" && handler.Payload!.Contains("\"model\":\"model-B\""), "runtime request uses latest persisted model");
        Check(handler.Payload!.Contains("\"temperature\":0.2") && handler.Payload.Contains("\"top_p\":0.8"),
            "runtime request uses persisted model sampling configuration");
    }

    var usage = await db.Queryable<AiUsageRecord>().Where(x => x.RequestId == requestId).FirstAsync();
    var audit = await db.Queryable<AiAuditRecord>().Where(x => x.RequestId == requestId).FirstAsync();
    Check(usage != null && usage.ModelCode == "general.dynamic" && usage.InputTokens == 11 && usage.OutputTokens == 3, "usage persisted from dynamic request");
    var auditDetails = audit == null ? "" : JsonSerializer.Serialize(audit.Details);
    Check(audit != null && audit.AssistantCode == "governance.test" && !audit.ExternalProcessing && auditDetails.Contains("dynamic-route"), "audit persisted without message body");
    Check(!auditDetails.Contains("\"test\"", StringComparison.OrdinalIgnoreCase), "audit details exclude prompt text");

    var toolRequestId = Guid.NewGuid();
    var toolAuditRecorder = new AiToolAuditRecorder(services, NullLogger<AiToolAuditRecorder>.Instance);
    var syntheticTool = new SyntheticReadTool();
    var toolRuntime = new AiToolRuntime([syntheticTool], toolAuditRecorder);
    var toolContext = new AiToolContext(
        toolRequestId, userId, null, "governance.tool", "tool-runtime",
        "general.dynamic", "INTERNAL");
    Check(toolRuntime.GetDescriptors().Count == 1
        && toolRuntime.GetDescriptors()[0].Code == SyntheticReadTool.Code,
        "tool runtime exposes registered descriptor");
    var toolResult = await toolRuntime.ExecuteAsync(
        SyntheticReadTool.Code, toolContext, "{\"id\":\"ARGUMENT-SECRET\"}");
    Check(toolResult.PayloadJson.Contains("TOOL-PAYLOAD-SECRET"), "tool runtime executes registered readonly tool");
    Check(await toolRuntime.IsResultCurrentAsync(
        SyntheticReadTool.Code, toolContext, "{\"id\":\"ARGUMENT-SECRET\"}", toolResult),
        "tool runtime revalidates prior result");
    var toolAudits = await db.Queryable<AiAuditRecord>()
        .Where(x => x.RequestId == toolRequestId)
        .OrderBy(x => x.CreatedAt)
        .ToListAsync();
    Check(toolAudits.Count == 2
        && toolAudits.Any(x => x.EventType == "tool.execute" && x.Success)
        && toolAudits.Any(x => x.EventType == "tool.revalidate" && x.Success),
        "tool execute and revalidation persist audit events");
    var toolAuditJson = JsonSerializer.Serialize(toolAudits.Select(x => x.Details));
    Check(!toolAuditJson.Contains("ARGUMENT-SECRET")
        && !toolAuditJson.Contains("TOOL-PAYLOAD-SECRET"),
        "tool audit excludes arguments and payload body");
    try
    {
        var writeRuntime = new AiToolRuntime([new SyntheticWriteTool()], toolAuditRecorder);
        await writeRuntime.ExecuteAsync(
            SyntheticWriteTool.Code, toolContext, "{\"value\":1}");
        throw new InvalidOperationException("Expected write tool rejection");
    }
    catch (UserFriendlyException exception)
    {
        Check(exception.Message.Contains("只读"), "tool runtime rejects write tools in first phase");
    }


    async Task RejectToolAsync(Func<Task> action, string expectedMessage, string label)
    {
        try
        {
            await action();
            throw new InvalidOperationException("Tool invocation unexpectedly passed: " + label);
        }
        catch (UserFriendlyException exception)
        {
            Check(exception.Message.Contains(expectedMessage), label);
        }
    }

    string OpenAiCallFragment(string toolName, string args, int index = 0) =>
        JsonSerializer.Serialize(new
        {
            choices = new[]
            {
                new
                {
                    delta = new
                    {
                        tool_calls = new[]
                        {
                            new { index, id = "call-1", type = "function", function = new { name = toolName, arguments = args } }
                        }
                    },
                    finish_reason = (string?)null
                }
            }
        });
    const string openAiToolDone = """{"choices":[{"delta":{},"finish_reason":"tool_calls"}]}""";
    var openAiCall = new AiSingleToolCallParser([SyntheticReadTool.Code]);
    openAiCall.AddOpenAiChunk(OpenAiCallFragment("test.", "{\"id\":"));
    openAiCall.AddOpenAiChunk(OpenAiCallFragment("read", "\"A\"}"));
    openAiCall.AddOpenAiChunk(openAiToolDone);
    openAiCall.AddOpenAiChunk("""{"choices":[],"usage":{"prompt_tokens":10}}""");
    var parsedOpenAi = openAiCall.Complete();
    Check(parsedOpenAi.CallId == "call-1" && parsedOpenAi.ToolCode == SyntheticReadTool.Code
        && parsedOpenAi.ArgumentsJson == "{\"id\":\"A\"}",
        "tool parser merges OpenAI-compatible streamed function arguments");

    var truncatedCall = new AiSingleToolCallParser([SyntheticReadTool.Code]);
    truncatedCall.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "{}"));
    await RejectToolAsync(() => { truncatedCall.Complete(); return Task.CompletedTask; },
        "不完整", "tool parser rejects truncated provider response");
    var unknownCall = new AiSingleToolCallParser([]);
    unknownCall.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "{}"));
    unknownCall.AddOpenAiChunk(openAiToolDone);
    await RejectToolAsync(() => { unknownCall.Complete(); return Task.CompletedTask; },
        "未授权", "tool parser rejects unapproved function name");
    var invalidArguments = new AiSingleToolCallParser([SyntheticReadTool.Code]);
    invalidArguments.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "[]"));
    invalidArguments.AddOpenAiChunk(openAiToolDone);
    await RejectToolAsync(() => { invalidArguments.Complete(); return Task.CompletedTask; },
        "JSON 对象", "tool parser rejects non-object function arguments");
    var unfinishedArguments = new AiSingleToolCallParser([SyntheticReadTool.Code]);
    unfinishedArguments.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "{"));
    unfinishedArguments.AddOpenAiChunk(openAiToolDone);
    await RejectToolAsync(() => { unfinishedArguments.Complete(); return Task.CompletedTask; },
        "有效 JSON", "tool parser rejects malformed streamed arguments");
    await RejectToolAsync(() =>
    {
        new AiSingleToolCallParser([SyntheticReadTool.Code])
            .AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "{}", index: 1));
        return Task.CompletedTask;
    }, "不完整", "tool parser rejects unexpected tool call index");
    await RejectToolAsync(() =>
    {
        var multi = new AiSingleToolCallParser([SyntheticReadTool.Code]);
        multi.AddOpenAiChunk("""{"choices":[{"delta":{"tool_calls":[{"index":0},{"index":1}]},"finish_reason":null}]}""");
        return Task.CompletedTask;
    }, "不完整", "tool parser rejects multiple tool calls");
    await RejectToolAsync(() =>
    {
        var longCall = new AiSingleToolCallParser([SyntheticReadTool.Code]);
        longCall.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, new string('x', 8001)));
        return Task.CompletedTask;
    }, "不完整", "tool parser bounds accumulated arguments");

    var ollamaCall = new AiSingleToolCallParser([SyntheticReadTool.Code]);
    ollamaCall.AddOllamaChunk("""{"message":{"tool_calls":[{"function":{"name":"test.read","arguments":{"id":"A"}}}]},"done":false}""");
    ollamaCall.AddOllamaChunk("""{"done":true,"done_reason":"stop"}""");
    var parsedOllama = ollamaCall.Complete();
    Check(parsedOllama.CallId == null && parsedOllama.ToolCode == SyntheticReadTool.Code
        && parsedOllama.ArgumentsJson == """{"id":"A"}""",
        "tool parser reads Ollama structured function arguments");
    await RejectToolAsync(() =>
    {
        var mixed = new AiSingleToolCallParser([SyntheticReadTool.Code]);
        mixed.AddOllamaChunk("""{"message":{"tool_calls":[{"function":{"name":"test.read","arguments":{}}},{"function":{"name":"test.read","arguments":{}}}]},"done":true}""");
        return Task.CompletedTask;
    }, "不完整", "tool parser rejects multiple Ollama calls");
    await RejectToolAsync(() =>
    {
        var mixed = new AiSingleToolCallParser([SyntheticReadTool.Code]);
        mixed.AddOpenAiChunk(OpenAiCallFragment(SyntheticReadTool.Code, "{}"));
        mixed.AddOllamaChunk("""{"done":true}""");
        return Task.CompletedTask;
    }, "不完整", "tool parser rejects mixed provider frames");

    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync("unregistered.read", toolContext, "{}"),
        "未注册", "unregistered tool is rejected");
    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext, " "),
        "参数", "empty tool arguments are rejected");
    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext, new string('x', 8001)),
        "超出限制", "oversized tool arguments are rejected");
    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext, "[]"),
        "JSON 对象", "tool arguments must be JSON object");
    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext, "{"),
        "有效的 JSON", "malformed tool arguments are rejected");
    await RejectToolAsync(
        () => toolRuntime.IsResultCurrentAsync(
            SyntheticReadTool.Code, toolContext, "null", toolResult),
        "JSON 对象", "tool revalidation rejects JSON null");
    await RejectToolAsync(
        () => toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext with { MaxDataLevel = "PUBLIC" }, "{}"),
        "数据等级", "assistant data level limits tool execution");
    await RejectToolAsync(
        () => toolRuntime.IsResultCurrentAsync(
            SyntheticReadTool.Code, toolContext, "{}", toolResult with { SourceId = "forged-tool" }),
        "复验来源", "revalidation rejects mismatched source identity");

    using (var canceledTool = new CancellationTokenSource())
    {
        canceledTool.Cancel();
        try
        {
            await toolRuntime.ExecuteAsync(SyntheticReadTool.Code, toolContext, "{}", canceledTool.Token);
            throw new InvalidOperationException("Canceled tool invocation unexpectedly passed");
        }
        catch (OperationCanceledException)
        {
            Check(true, "pre-canceled tool request is rejected");
        }
    }

    var slowRequestId = Guid.NewGuid();
    var slowContext = toolContext with { RequestId = slowRequestId };
    var slowRuntime = new AiToolRuntime([new SyntheticSlowTool()], toolAuditRecorder);
    await RejectToolAsync(
        () => slowRuntime.ExecuteAsync(SyntheticSlowTool.Code, slowContext, "{}"),
        "执行超时", "tool execution enforces 15-second timeout");
    await RejectToolAsync(
        () => slowRuntime.IsResultCurrentAsync(
            SyntheticSlowTool.Code, slowContext, "{}",
            new AiToolResult("{}", "INTERNAL", SyntheticSlowTool.Code, "test.target")),
        "复验超时", "tool revalidation enforces 15-second timeout");
    var timeoutAudits = await db.Queryable<AiAuditRecord>()
        .Where(x => x.RequestId == slowRequestId).ToListAsync();
    Check(timeoutAudits.Count == 2
        && timeoutAudits.Any(x => x.EventType == "tool.execute" && x.ErrorCode == "timeout" && !x.Success)
        && timeoutAudits.Any(x => x.EventType == "tool.revalidate" && x.ErrorCode == "timeout" && !x.Success),
        "tool timeouts persist bounded audit events");
    Check(!JsonSerializer.Serialize(timeoutAudits).Contains("TOOL-PAYLOAD-SECRET"),
        "tool timeout audit excludes result body");

    var access = new AiAssistantAccessService(db);
    var roleId = Guid.NewGuid();
    var orgId = Guid.NewGuid();
    var otherOrgId = Guid.NewGuid();
    var assistantId = Guid.NewGuid();
    var now = DateTime.UtcNow;
    await db.Insertable(new SUser
    {
        Id = userId, Account = "ai-workbench", LoginName = "ai-workbench",
        PasswordHash = "synthetic-only", State = 1, CreatedAt = now
    }).ExecuteCommandAsync();
    await db.Insertable(new SRole
    {
        Id = roleId, Code = "ai-workbench-role", Name = "Workbench role",
        Enabled = true, CreatedAt = now
    }).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = userId, RoleId = roleId, CreatedAt = now }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        new SOrg { Id = orgId, Code = "workbench-a", Name = "Org A", Enabled = true, CreatedAt = now },
        new SOrg { Id = otherOrgId, Code = "workbench-b", Name = "Org B", Enabled = true, CreatedAt = now }
    }).ExecuteCommandAsync();
    await db.Insertable(new SUserOrg { UserId = userId, OrgId = orgId, CreatedAt = now }).ExecuteCommandAsync();
    await db.Insertable(new AiAssistant
    {
        Id = assistantId, Code = "test.workbench", Name = "Workbench", ModelRouteCode = "general.dynamic",
        MaxDataLevel = "INTERNAL", Enabled = true, CreatedAt = now
    }).ExecuteCommandAsync();
    Check((await access.GetAvailableAsync(userId, orgId)).Count == 0,
        "workbench assistants deny access without explicit grants");
    var grantId = Guid.NewGuid();
    await db.Insertable(new AiAssistantGrant
    {
        Id = grantId, AssistantId = assistantId, RoleId = roleId, OrgId = orgId, CreatedAt = now
    }).ExecuteCommandAsync();
    Check((await access.GetAvailableAsync(userId, orgId)).Any(x => x.Id == assistantId),
        "workbench access honors existing role plus organization membership");
    Check((await access.GetAvailableAsync(userId, otherOrgId)).Count == 0,
        "workbench access rejects other organization");
    await db.Updateable<SRole>().SetColumns(x => x.Enabled == false).Where(x => x.Id == roleId).ExecuteCommandAsync();
    Check((await access.GetAvailableAsync(userId, orgId)).Count == 0,
        "workbench access follows role disable without restarting");
    await db.Updateable<SRole>().SetColumns(x => x.Enabled == true).Where(x => x.Id == roleId).ExecuteCommandAsync();
    await db.Updateable<AiAssistantGrant>().SetColumns(x => x.OrgId == null)
        .Where(x => x.Id == grantId).ExecuteCommandAsync();
    Check((await access.GetAvailableAsync(userId, orgId)).Any(x => x.Id == assistantId),
        "workbench wildcard organization grant applies to role members");

    var conversationId = Guid.NewGuid();
    var messageId = Guid.NewGuid();
    await db.Insertable(new AiConversation
    {
        Id = conversationId, UserId = userId, OrgId = orgId, AssistantId = assistantId,
        Title = "Synthetic conversation", DataLevel = "INTERNAL",
        CreatedAt = now, UpdatedAt = now
    }).ExecuteCommandAsync();
    await db.Insertable(new AiMessage
    {
        Id = messageId, ConversationId = conversationId, ClientMessageId = Guid.NewGuid(),
        Role = "user", Content = "SYNTHETIC-CONTENT", Status = "completed",
        CreatedAt = now, UpdatedAt = now
    }).ExecuteCommandAsync();
    Check((await db.Queryable<AiMessage>().Where(x => x.ConversationId == conversationId)
        .FirstAsync())?.Content == "SYNTHETIC-CONTENT",
        "workbench conversation and messages persist through A1 schema");

    var assistantTools = new AiAssistantToolService(
        db, access, new AiToolRuntime([syntheticTool, new SyntheticWriteTool()], toolAuditRecorder), catalog);
    var toolGenerationId = Guid.NewGuid();
    Task<AiToolResult> UseAssistantToolAsync(Guid actingUser, Guid? actingOrg, Guid targetConversationId,
        string code = SyntheticReadTool.Code) =>
        assistantTools.ExecuteAsync(actingUser, actingOrg, targetConversationId, toolGenerationId, code, "{}");
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "生成请求", "assistant tool requires an active generation lease");
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingRequestId == toolGenerationId)
        .SetColumns(x => x.GeneratingAt == now)
        .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    Check((await assistantTools.GetAvailableDescriptorsAsync(
        userId, orgId, conversationId, toolGenerationId)).Count == 0,
        "assistant tool descriptor list defaults to empty");
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "未授权", "assistant tool defaults to deny");
    var permittedCodes = new List<string> { SyntheticReadTool.Code, SyntheticWriteTool.Code, "test.missing" };
    await db.Updateable<AiAssistant>()
        .SetColumns(x => x.AllowedToolCodes == permittedCodes)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    Check((await assistantTools.GetAvailableDescriptorsAsync(
        userId, orgId, conversationId, toolGenerationId)).Count == 0,
        "assistant tool discovery requires a positive round limit");
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "未授权", "assistant tool requires positive round limit");
    await db.Updateable<AiAssistant>().SetColumns(x => x.MaxToolRounds == 1)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    var descriptors = await assistantTools.GetAvailableDescriptorsAsync(
        userId, orgId, conversationId, toolGenerationId);
    Check(descriptors.Count == 1 && descriptors[0].Code == SyntheticReadTool.Code,
        "assistant tool discovery excludes write tools and unregistered codes");
    var acceptedToolResult = await UseAssistantToolAsync(userId, orgId, conversationId);
    Check(acceptedToolResult.SourceId == SyntheticReadTool.Code,
        "assistant tool uses current grants and allowed codes");
    await assistantTools.RevalidateAsync(
        userId, orgId, conversationId, toolGenerationId, SyntheticReadTool.Code, "{}", acceptedToolResult, "general.dynamic");
    Check(true, "assistant tool result passes final revalidation");
    await RejectToolAsync(
        () => assistantTools.RevalidateAsync(
            userId, orgId, conversationId, toolGenerationId, SyntheticReadTool.Code, "{}", acceptedToolResult, "other.route"),
        "路由已变化", "assistant tool final revalidation enforces original model route");
    var changedRouteCode = debugRoutes.Select(x => x.RouteCode).First(x => x != "general.dynamic");
    await db.Updateable<AiAssistant>()
        .SetColumns(x => x.ModelRouteCode == changedRouteCode)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => assistantTools.RevalidateAsync(
            userId, orgId, conversationId, toolGenerationId, SyntheticReadTool.Code, "{}", acceptedToolResult, "general.dynamic"),
        "路由已变化", "assistant tool rejects route change during answer generation");
    await db.Updateable<AiAssistant>()
        .SetColumns(x => x.ModelRouteCode == "general.dynamic")
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    syntheticTool.IsCurrent = false;
    await RejectToolAsync(
        () => assistantTools.RevalidateAsync(
            userId, orgId, conversationId, toolGenerationId, SyntheticReadTool.Code, "{}", acceptedToolResult, "general.dynamic"),
        "业务数据已变化", "assistant tool rejects stale source before answer");
    syntheticTool.IsCurrent = true;
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId, SyntheticWriteTool.Code),
        "只读", "assistant tool runtime refuses a configured write tool");
    await RejectToolAsync(
        () => assistantTools.ExecuteAsync(userId, orgId, conversationId, Guid.NewGuid(),
            SyntheticReadTool.Code, "{}"),
        "生成请求", "assistant tool rejects a different generation request");
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId, "test.unknown"),
        "未授权", "assistant tool rejects unlisted tool before runtime");
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, otherOrgId, conversationId),
        "不存在或无法查看", "assistant tool rejects cross-organization conversation");
    await RejectToolAsync(
        () => assistantTools.GetAvailableDescriptorsAsync(
            userId, otherOrgId, conversationId, toolGenerationId),
        "不存在或无法查看", "assistant tool discovery cannot cross organizations");
    await RejectToolAsync(
        () => UseAssistantToolAsync(Guid.NewGuid(), orgId, conversationId),
        "不存在或无法查看", "assistant tool rejects other conversation owner");

    var emptyCodes = new List<string>();
    syntheticTool.BeforeReturn = async () =>
        await db.Updateable<AiAssistant>().SetColumns(x => x.AllowedToolCodes == emptyCodes)
            .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "未授权", "assistant tool denies revoked code after execution");
    syntheticTool.BeforeReturn = null;
    await RejectToolAsync(
        () => assistantTools.RevalidateAsync(
            userId, orgId, conversationId, toolGenerationId, SyntheticReadTool.Code, "{}", acceptedToolResult, "general.dynamic"),
        "未授权", "assistant tool revalidation denies revoked descriptor");
    await db.Updateable<AiAssistant>().SetColumns(x => x.AllowedToolCodes == permittedCodes)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();
    var takeoverRequestId = Guid.NewGuid();
    syntheticTool.BeforeReturn = async () =>
        await db.Updateable<AiConversation>()
            .SetColumns(x => x.GeneratingRequestId == takeoverRequestId)
            .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "生成请求", "assistant tool rejects lease takeover during execution");
    syntheticTool.BeforeReturn = null;
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingRequestId == toolGenerationId)
        .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    syntheticTool.BeforeReturn = async () =>
        await db.Updateable<AiConversation>()
            .SetColumns(x => x.GeneratingAt == null)
            .SetColumns(x => x.GeneratingRequestId == null)
            .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "生成请求", "assistant tool rejects a completed generation after execution");
    syntheticTool.BeforeReturn = null;
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingAt == now)
        .SetColumns(x => x.GeneratingRequestId == toolGenerationId)
        .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    await db.Updateable<SRole>().SetColumns(x => x.Enabled == false)
        .Where(x => x.Id == roleId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "无权", "assistant tool rejects disabled role");
    await db.Updateable<SRole>().SetColumns(x => x.Enabled == true)
        .Where(x => x.Id == roleId).ExecuteCommandAsync();
    await db.Updateable<AiConversation>().SetColumns(x => x.Status == "archived")
        .Where(x => x.Id == conversationId).ExecuteCommandAsync();
    await RejectToolAsync(
        () => UseAssistantToolAsync(userId, orgId, conversationId),
        "不存在或无法查看", "assistant tool rejects archived conversation");

    var promptId = Guid.NewGuid();
    var publishedId = Guid.NewGuid();
    await db.Insertable(new AiPrompt
    {
        Id = promptId, Code = "workbench.prompt", Name = "Workbench prompt", CreatedAt = now
    }).ExecuteCommandAsync();
    await db.Insertable(new AiPromptVersion
    {
        Id = publishedId, PromptId = promptId, VersionNo = 1, Status = "published",
        SystemPrompt = "SYNTHETIC-PUBLISHED-PROMPT", CreatedBy = userId, CreatedAt = now
    }).ExecuteCommandAsync();
    await db.Updateable<AiAssistant>().SetColumns(x => x.PromptVersionId == publishedId)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();

    var uow = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var workbench = new AiConversationService(db, uow, access, runtime, catalog, options, accessor);
    var newConversationId = await workbench.CreateAsync(userId, orgId, new CreateAiConversationInput { AssistantId = assistantId });
    var savedConversation = await db.Queryable<AiConversation>()
        .Where(x => x.Id == newConversationId).FirstAsync();
    Check(savedConversation?.PromptVersionId == publishedId,
        "workbench binds published prompt at conversation creation");

    await db.Updateable<AiAssistant>().SetColumns(x => x.PromptVersionId == null)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();

    var clientMessageId = Guid.NewGuid();
    var firstStream = workbench.SendAsync(userId, orgId, newConversationId, new SendAiConversationInput
    {
        ClientMessageId = clientMessageId, Content = "First synthetic request"
    }).GetAsyncEnumerator();
    Check(await firstStream.MoveNextAsync() && firstStream.Current.Event == "message.started",
        "workbench persists message before streaming starts");
    var concurrentRejected = false;
    try
    {
        await foreach (var _ in workbench.SendAsync(userId, orgId, newConversationId, new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(), Content = "Concurrent synthetic request"
        })) { }
    }
    catch (UserFriendlyException) { concurrentRejected = true; }
    Check(concurrentRejected, "workbench allows only one active generation per conversation");
    await firstStream.DisposeAsync();
    var userMessage = await db.Queryable<AiMessage>().Where(x => x.ClientMessageId == clientMessageId).FirstAsync();
    var failedAnswer = await db.Queryable<AiMessage>()
        .Where(x => x.ReplyToId == userMessage.Id).FirstAsync();
    Check(failedAnswer.Status == "failed" &&
          (await db.Queryable<AiConversation>().Where(x => x.Id == newConversationId).FirstAsync()).GeneratingAt == null,
        "workbench interrupted stream releases lease and marks answer failed");

    var duplicateRejected = false;
    try
    {
        await foreach (var _ in workbench.SendAsync(userId, orgId, newConversationId, new SendAiConversationInput
        {
            ClientMessageId = clientMessageId, Content = "Duplicate synthetic request"
        })) { }
    }
    catch (UserFriendlyException) { duplicateRejected = true; }
    Check(duplicateRejected, "workbench rejects duplicate client message id");

    var events = new List<AiConversationStreamEvent>();
    await foreach (var streamEvent in workbench.RetryAsync(userId, orgId, newConversationId, userMessage.Id, false))
        events.Add(streamEvent);
    var answer = await db.Queryable<AiMessage>().Where(x => x.Id == failedAnswer.Id).FirstAsync();
    Check(events.Any(x => x.Event == "message.completed") && answer.Status == "completed" &&
          answer.Content == "dynamic-ok" &&
          await db.Queryable<AiMessage>().Where(x => x.ReplyToId == userMessage.Id).CountAsync() == 1,
        "workbench retry reuses the failed answer without duplicating messages");
    Check(handler.Payload?.Contains("SYNTHETIC-PUBLISHED-PROMPT") == true,
        "workbench preserves conversation prompt even when assistant binding changes");

    var httpContext = new DefaultHttpContext
    {
        User = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("Uid", userId.ToString()),
            new Claim("OrgId", orgId.ToString())
        ], "synthetic"))
    };
    using var responseBody = new MemoryStream();
    httpContext.Response.Body = responseBody;
    var controller = new AiConversationController(workbench)
    {
        ControllerContext = new ControllerContext { HttpContext = httpContext }
    };
    var httpConversationId = await workbench.CreateAsync(userId, orgId,
        new CreateAiConversationInput { AssistantId = assistantId });
    await controller.SendAsync(httpConversationId, new SendAiConversationInput
    {
        ClientMessageId = Guid.NewGuid(), Content = "SSE wire contract"
    }, CancellationToken.None);
    responseBody.Position = 0;
    var responseText = await new StreamReader(responseBody).ReadToEndAsync();
    Check(httpContext.Response.ContentType == "text/event-stream; charset=utf-8" &&
          responseText.Contains("event: message.started\ndata:") &&
          responseText.Contains("event: content.delta\ndata:") &&
          responseText.Contains("event: message.completed\ndata:") &&
          responseText.Contains("\"content\":\"dynamic-ok\""),
        "workbench controller writes complete SSE event frames");

    var recoveryConversationId = await workbench.CreateAsync(userId, orgId,
        new CreateAiConversationInput { AssistantId = assistantId });
    var expiredStream = workbench.SendAsync(userId, orgId, recoveryConversationId,
        new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(), Content = "Expired lease request"
        }).GetAsyncEnumerator();
    Check(await expiredStream.MoveNextAsync() && expiredStream.Current.Event == "message.started",
        "workbench first lease acquired");
    var expiredAt = DateTime.UtcNow.AddMinutes(-13);
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingAt == expiredAt)
        .Where(x => x.Id == recoveryConversationId).ExecuteCommandAsync();
    var replacementStream = workbench.SendAsync(userId, orgId, recoveryConversationId,
        new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(), Content = "Replacement request"
        }).GetAsyncEnumerator();
    Check(await replacementStream.MoveNextAsync() && replacementStream.Current.Event == "message.started",
        "workbench expired lease can be recovered");
    var replacementLease = await db.Queryable<AiConversation>()
        .Where(x => x.Id == recoveryConversationId).FirstAsync();
    await expiredStream.DisposeAsync();
    var leaseAfterOldCleanup = await db.Queryable<AiConversation>()
        .Where(x => x.Id == recoveryConversationId).FirstAsync();
    Check(leaseAfterOldCleanup.GeneratingRequestId == replacementLease.GeneratingRequestId &&
          leaseAfterOldCleanup.GeneratingAt.HasValue,
        "workbench old request cleanup cannot clear replacement lease");
    await replacementStream.DisposeAsync();
    Check((await db.Queryable<AiConversation>()
        .Where(x => x.Id == recoveryConversationId).FirstAsync()).GeneratingAt == null,
        "workbench replacement lease releases after interruption");

    await db.Updateable<SRole>().SetColumns(x => x.Enabled == false)
        .Where(x => x.Id == roleId).ExecuteCommandAsync();
    Check((await workbench.GetAssistantsAsync(userId, orgId)).Count == 0,
        "workbench revoked role hides assistant immediately");
    Check((await workbench.GetAsync(userId, orgId, newConversationId)).Id == newConversationId &&
          (await workbench.GetMessagesAsync(userId, orgId, newConversationId, 1, 30)).Items.Count > 0,
        "workbench revoked role retains own conversation history");
    var revokedSendRejected = false;
    try
    {
        await foreach (var _ in workbench.SendAsync(userId, orgId, newConversationId,
            new SendAiConversationInput { ClientMessageId = Guid.NewGuid(), Content = "After revoke" })) { }
    }
    catch (UserFriendlyException) { revokedSendRejected = true; }
    Check(revokedSendRejected, "workbench revoked role prevents sending to old conversation");
    var revokedCreateRejected = false;
    try
    {
        await workbench.CreateAsync(userId, orgId,
            new CreateAiConversationInput { AssistantId = assistantId });
    }
    catch (UserFriendlyException) { revokedCreateRejected = true; }
    Check(revokedCreateRejected, "workbench revoked role prevents new conversation");
    var otherUserDenied = false;
    try { await workbench.GetAsync(Guid.NewGuid(), orgId, newConversationId); }
    catch (UserFriendlyException) { otherUserDenied = true; }
    Check(otherUserDenied, "workbench conversation remains private to its owner");
    var otherOrgDenied = false;
    try { await workbench.GetAsync(userId, otherOrgId, newConversationId); }
    catch (UserFriendlyException) { otherOrgDenied = true; }
    Check(otherOrgDenied, "workbench conversation remains isolated to its organization");

    // A23-01 / A23-02 专项测试：工作台单轮 Tool Calling、整理回答、输出前复验与租约生命周期
    await db.Updateable<SRole>().SetColumns(x => x.Enabled == true)
        .Where(x => x.Id == roleId).ExecuteCommandAsync();
    permittedCodes = [SyntheticReadTool.Code];
    await db.Updateable<AiAssistant>()
        .SetColumns(x => x.MaxToolRounds == 1)
        .SetColumns(x => x.AllowedToolCodes == permittedCodes)
        .Where(x => x.Id == assistantId).ExecuteCommandAsync();

    var toolWorkbench = new AiConversationService(db, uow, access, runtime, catalog, options, accessor, assistantTools);
    var toolConversationId = await toolWorkbench.CreateAsync(userId, orgId, new CreateAiConversationInput { AssistantId = assistantId });

    handler.ReceivedPayloads.Clear();
    var round1ToolChunk = "{\"message\":{\"tool_calls\":[{\"function\":{\"name\":\"test.read\",\"arguments\":{\"id\":\"123\"}}}]},\"done\":false}\n{\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":15,\"eval_count\":5}\n";
    var round2TextChunk = "{\"message\":{\"content\":\"业务查询成功：TOOL-PAYLOAD-SECRET\"},\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":20,\"eval_count\":8}\n";

    handler.ResponseProvider = _ =>
    {
        var p = handler.ReceivedPayloads.LastOrDefault() ?? "";
        if (p.Contains("\"role\":\"tool\""))
            return round2TextChunk;
        return round1ToolChunk;
    };

    var toolEvents = new List<AiConversationStreamEvent>();
    await foreach (var streamEvent in toolWorkbench.SendAsync(userId, orgId, toolConversationId, new SendAiConversationInput
    {
        ClientMessageId = Guid.NewGuid(),
        Content = "查看业务数据"
    }))
    {
        toolEvents.Add(streamEvent);
    }

    var deltaEvents = toolEvents.Where(x => x.Event == "content.delta").ToList();
    var completedEvent = toolEvents.FirstOrDefault(x => x.Event == "message.completed");
    var dbAnswer = await db.Queryable<AiMessage>().Where(x => x.ConversationId == toolConversationId && x.Role == "assistant").FirstAsync();

    Check(deltaEvents.Count == 1 && deltaEvents[0].Data.ToString()!.Contains("TOOL-PAYLOAD-SECRET")
          && completedEvent != null
          && dbAnswer.Status == "completed"
          && dbAnswer.Content.Contains("TOOL-PAYLOAD-SECRET")
          && (await db.Queryable<AiConversation>().Where(x => x.Id == toolConversationId).FirstAsync()).GeneratingAt == null,
        "workbench single turn tool call executes and delivers answer after revalidation");

    Check(handler.ReceivedPayloads.Count == 2
          && handler.ReceivedPayloads[0].Contains("\"tools\"")
          && handler.ReceivedPayloads[1].Contains("\"role\":\"tool\"")
          && handler.ReceivedPayloads[1].Contains("TOOL-PAYLOAD-SECRET"),
        "workbench passes tool definitions in round 1 and tool exchange in round 2");

    syntheticTool.IsCurrent = false;
    var failEvents = new List<AiConversationStreamEvent>();
    var revalidationFailed = false;
    try
    {
        await foreach (var streamEvent in toolWorkbench.SendAsync(userId, orgId, toolConversationId, new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(),
            Content = "再次查询"
        }))
        {
            failEvents.Add(streamEvent);
        }
    }
    catch (UserFriendlyException ex) when (ex.Message.Contains("业务数据已变化"))
    {
        revalidationFailed = true;
    }
    syntheticTool.IsCurrent = true;

    var latestAnswer = await db.Queryable<AiMessage>().Where(x => x.ConversationId == toolConversationId && x.Role == "assistant")
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).FirstAsync();

    Check(revalidationFailed
          && failEvents.All(x => x.Event != "content.delta")
          && latestAnswer.Status == "failed"
          && (await db.Queryable<AiConversation>().Where(x => x.Id == toolConversationId).FirstAsync()).GeneratingAt == null,
        "workbench revalidation failure suppresses answer delta and releases lease");

    handler.ResponseProvider = null;

    Console.WriteLine($"PASS {checks} AI governance and workbench checks; isolated schema only");
    return 0;
}
catch (Exception exception)
{
    Console.Error.WriteLine(exception);
    return 1;
}
finally
{
    Environment.SetEnvironmentVariable("ASTER_AI_SECRET_KEY", originalSecretKey);
    if (admin != null)
    {
        if (schema != null)
        {
            await using var drop = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin);
            await drop.ExecuteNonQueryAsync();
        }
        await admin.DisposeAsync();
    }
}

sealed class StubFactory(StubHandler handler) : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(handler, false) { Timeout = Timeout.InfiniteTimeSpan };
}

sealed class StubHandler : HttpMessageHandler
{
    public string Body { get; set; } = "";
    public string? Payload { get; private set; }
    public List<string> ReceivedPayloads { get; } = [];
    public Func<HttpRequestMessage, string>? ResponseProvider { get; set; }
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Payload = request.Content == null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
        if (Payload != null) ReceivedPayloads.Add(Payload);
        var body = ResponseProvider != null ? ResponseProvider(request) : Body;
        return new(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8) };
    }
}

sealed class DiagnosticLogger<T> : Microsoft.Extensions.Logging.ILogger<T>
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => true;
    public void Log<TState>(Microsoft.Extensions.Logging.LogLevel logLevel, Microsoft.Extensions.Logging.EventId eventId,
        TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        if (exception != null) Console.Error.WriteLine($"DIAGNOSTIC {typeof(T).Name}: {exception.GetType().Name}: {exception.Message}\n{exception.StackTrace}");
    }
}

sealed class SyntheticReadTool : IAiTool
{
    public const string Code = "test.read";
    public Func<Task>? BeforeReturn { get; set; }
    public bool IsCurrent { get; set; } = true;
    public AiToolDescriptor Descriptor { get; } = new(
        Code, "Synthetic read", "Synthetic readonly tool",
        "{\"type\":\"object\"}", "INTERNAL", true, []);

    public async Task<AiToolResult> ExecuteAsync(
        AiToolContext context, string argumentsJson, CancellationToken cancellationToken = default)
    {
        if (BeforeReturn != null) await BeforeReturn();
        return new AiToolResult(
            "{\"value\":\"TOOL-PAYLOAD-SECRET\"}",
            "INTERNAL", Code, "test.target", Guid.Parse("11111111-1111-1111-1111-111111111111"), "7");
    }

    public Task<bool> IsResultCurrentAsync(
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default) => Task.FromResult(IsCurrent);
}

sealed class SyntheticWriteTool : IAiTool
{
    public const string Code = "test.write";
    public AiToolDescriptor Descriptor { get; } = new(
        Code, "Synthetic write", "Synthetic write tool",
        "{\"type\":\"object\"}", "INTERNAL", false, []);

    public Task<AiToolResult> ExecuteAsync(
        AiToolContext context, string argumentsJson, CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("Write tool must never execute");

    public Task<bool> IsResultCurrentAsync(
        AiToolContext context,
        string argumentsJson,
        AiToolResult previousResult,
        CancellationToken cancellationToken = default) => Task.FromResult(false);
}

sealed class SyntheticSlowTool : IAiTool
{
    public const string Code = "test.slow";
    public AiToolDescriptor Descriptor { get; } = new(
        Code, "Synthetic slow read", "Synthetic delayed readonly tool",
        "{\"type\":\"object\"}", "INTERNAL", true, []);

    public async Task<AiToolResult> ExecuteAsync(
        AiToolContext context, string argumentsJson, CancellationToken cancellationToken = default)
    {
        await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
        throw new InvalidOperationException("Slow tool should be canceled.");
    }

    public async Task<bool> IsResultCurrentAsync(
        AiToolContext context, string argumentsJson,
        AiToolResult previousResult, CancellationToken cancellationToken = default)
    {
        await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
        return false;
    }
}
