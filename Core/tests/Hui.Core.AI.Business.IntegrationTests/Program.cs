using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Hui.Core.AI;
using Hui.Core.ERP.Admin;
using Hui.Core.ERP.Admin.Controllers;
using Hui.Core.ERP.Entities;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Hui.Core.AI.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Microsoft.Extensions.Options;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var originalSecretKey = Environment.GetEnvironmentVariable("ASTER_AI_SECRET_KEY");
Environment.SetEnvironmentVariable("ASTER_AI_SECRET_KEY", "synthetic-business-test-master-key");
NpgsqlConnection? admin = null;
string? schema = null;
var checks = 0;
var stage = "configuration";
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_AI_BUSINESS_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    stage = "connection settings";
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    schema = "ai_business_test_" + Guid.NewGuid().ToString("N");
    admin = new(settings.ConnectionString);
    stage = "database connection";
    await admin.OpenAsync();
    await using (var create = new NpgsqlCommand($"create schema {schema}", admin)) await create.ExecuteNonQueryAsync();
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    stage = "isolated schema tables";
    var sqlDir = Directory.Exists(Path.Combine(Environment.CurrentDirectory, "Core", "sql"))
        ? Path.Combine(Environment.CurrentDirectory, "Core", "sql")
        : Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../Core/sql"));
    var migrationSql = string.Join("\n", await Task.WhenAll(new[]
    {
        "123_ai_platform_governance.sql", "125_ai_assistant_workbench.sql"
    }.Select(name => File.ReadAllTextAsync(Path.Combine(sqlDir, name)))));
    await using (var migrate = new NpgsqlCommand(migrationSql, new NpgsqlConnection(settings.ConnectionString)))
    {
        await migrate.Connection!.OpenAsync();
        await migrate.ExecuteNonQueryAsync();
    }
    db.CodeFirst.InitTables(typeof(SUser), typeof(SEmployee), typeof(SOrg), typeof(SDepartment), typeof(SUserOrg),
        typeof(SUserRole), typeof(SRole), typeof(SRolePerm), typeof(SRoleFixed), typeof(SFixedRole),
        typeof(ErpPurchaseOrder), typeof(ErpPurchaseOrderItem), typeof(ErpPurchaseOrderItemLink),
        typeof(ErpProject), typeof(ErpSupplier), typeof(ErpCurrency));
    stage = "synthetic fixtures";
    var userId = Guid.NewGuid(); var orgId = Guid.NewGuid(); var deptId = Guid.NewGuid();
    var foreignOrg = Guid.NewGuid(); var orderId = Guid.NewGuid(); var foreignOrderId = Guid.NewGuid();
    var roleId = Guid.NewGuid(); var supplierId = Guid.NewGuid(); var currencyId = Guid.NewGuid();
    await db.Insertable(new SUser { Id = userId, State = 1, Account = "ai-fixture", LoginName = "ai-fixture", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SOrg { Id = orgId, Code = "FIXTURE", Name = "测试组织", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SUserOrg { UserId = userId, OrgId = orgId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SDepartment { Id = deptId, OrgId = orgId, Code = "PURCHASE", Name = "测试采购", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SEmployee { Id = Guid.NewGuid(), UserId = userId, OrgId = orgId, DeptId = deptId,
        TopDeptId = deptId, EmployeeNo = "AI001", Name = "测试采购员", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SRole { Id = roleId, Code = "AI_TEST", Name = "测试采购角色", Enabled = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = userId, RoleId = roleId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    async Task GrantAsync() => await db.Insertable(new SRolePerm { RoleId = roleId, PermCode = ErpPurchaseAssistantAppService.PermissionCode, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await GrantAsync();
    await db.Insertable(new ErpSupplier { Id = supplierId, OrgId = orgId, Code = "SUP001", Name = "合成供应商", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new ErpCurrency { Id = currencyId, Code = "CNY", Name = "人民币", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new List<ErpPurchaseOrder>
    {
        new() { Id = orderId, OrgId = orgId, OrderNo = "PO-AI-001", SupplierId = supplierId, SupplierName = "合成供应商", CurrencyId = currencyId,
            Status = "OPEN", Revision = 3, OrderDate = DateTime.UtcNow.Date, CreatedAt = DateTime.UtcNow, CreatedBy = userId, DirectPurchaseReason = "SECRET-REASON" },
        new() { Id = foreignOrderId, OrgId = foreignOrg, OrderNo = "FOREIGN-SECRET", SupplierId = supplierId, SupplierName = "不可见供应商", CurrencyId = currencyId,
            Revision = 1, OrderDate = DateTime.UtcNow.Date, CreatedAt = DateTime.UtcNow, CreatedBy = userId }
    }).ExecuteCommandAsync();
    await db.Insertable(new ErpPurchaseOrderItem { Id = Guid.NewGuid(), OrderId = orderId, LineNo = 1,
        MaterialId = Guid.NewGuid(), MaterialName = "合成螺栓", UomId = Guid.NewGuid(), OrderedQty = 12,
        UnitPrice = 987654321, TaxRate = 0.13m, Remark = "SECRET-REMARK", ExpectedDate = DateTime.UtcNow.Date.AddDays(7) }).ExecuteCommandAsync();
    var mock = new ModelStub();
    var logs = new CaptureLogger();
    var permissions = new UserPermissionService(db);
    var orders = new ErpPurchaseOrderAdminService(db, null!, null!, null!);
    var toolRuntime = new AiToolRuntime([new ErpPurchaseOrderGetAiTool(db, permissions, orders)]);
    var routePolicy = new TestRoutePolicy();
    var service = new ErpPurchaseAssistantAppService(toolRuntime, routePolicy, mock, logs);
    var sql = new List<string>();
    db.Aop.OnLogExecuting = (statement, _) => sql.Add(statement);
    void Check(bool result, string label)
    {
        stage = label;
        if (!result) throw new InvalidOperationException(label);
        checks++; Console.WriteLine("PASS " + label);
    }
    AskErpPurchaseAssistantInput Input(string question = "QUESTION-PRIVATE") => new() { Question = question };
    async Task RejectAsync(Func<Task> action, string message, bool expectNoModel = true)
    {
        var calls = mock.Calls;
        try { await action(); throw new InvalidOperationException("Expected rejection"); }
        catch (UserFriendlyException exception) { Check(exception.Message.Contains(message), "rejection " + message); }
        if (expectNoModel) Check(mock.Calls == calls, "rejected request did not call model");
    }
    sql.Clear();
    var result = await service.AskAsync(userId, orgId, orderId, Input());
    Check(result.Source.BusinessId == orderId && result.Source.Revision == 3 && result.Source.Items.Single().OrderedQty == 12, "source binding and real database facts");
    Check(result.Source.ReadAt.Kind == DateTimeKind.Utc && result.RequestId != Guid.Empty && result.PromptVersion == ErpPurchaseAssistantAppService.PromptVersion, "versioned source and audit identity");
    Check(sql.All(x => x.TrimStart().StartsWith("SELECT", StringComparison.OrdinalIgnoreCase)), "business request performs no database writes");
    Check(sql.Count(x => x.Contains("erp_purchase_order")) == 3
        && sql.All(x => !x.Contains("unit_price") && !x.Contains("tax_rate") && !x.Contains("remark")),
        "bounded source queries plus revision-only revalidation exclude finance and free text columns");
    Check(!mock.Last!.SourceJson.Contains("987654321") && !mock.Last.SourceJson.Contains("SECRET-") && !mock.Last.SourceJson.Contains("unitPrice"), "sensitive fields removed before model");
    Check(mock.Last.SystemInstruction.Contains("不可信") && mock.Last.SystemInstruction.Contains("收货明细"), "grounding and missing facts prompt");
    Check(logs.Events.All(x => !x.Contains("QUESTION-PRIVATE") && !x.Contains("SECRET-") && !x.Contains("ANSWER-PRIVATE")), "audit events exclude question source and answer");
    Check(logs.Events.Last().Contains("success") && logs.Events.Last().Contains(orderId.ToString()), "audit event links success and object");
    await RejectAsync(() => service.AskAsync(userId, orgId, foreignOrderId, Input()), "不存在或无法查看");
    await RejectAsync(() => service.AskAsync(userId, orgId, Guid.NewGuid(), Input()), "不存在或无法查看");
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, new() { Question = "q", ModelCode = "external.deepseek" }), "受控本地");
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input(new string('中', 501))), "500字");
    await db.Deleteable<SRolePerm>().Where(x => x.RoleId == roleId).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "没有查看"); await GrantAsync();
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 0).Where(x => x.UserId == userId).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "员工身份");
    await db.Updateable<SEmployee>().SetColumns(x => x.State == 1).Where(x => x.UserId == userId).ExecuteCommandAsync();
    await db.Updateable<SDepartment>().SetColumns(x => x.Enabled == false).Where(x => x.Id == deptId).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "部门不可用");
    await db.Updateable<SDepartment>().SetColumns(x => x.Enabled == true).Where(x => x.Id == deptId).ExecuteCommandAsync();
    await db.Updateable<SUser>().SetColumns(x => x.State == 0).Where(x => x.Id == userId).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "员工身份");
    await db.Updateable<SUser>().SetColumns(x => x.State == 1).Where(x => x.Id == userId).ExecuteCommandAsync();
    await db.Updateable<SOrg>().SetColumns(x => x.Enabled == false).Where(x => x.Id == orgId).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "员工身份");
    await db.Updateable<SOrg>().SetColumns(x => x.Enabled == true).Where(x => x.Id == orgId).ExecuteCommandAsync();
    mock.BeforeReturn = async () => { await db.Deleteable<SRolePerm>().Where(x => x.RoleId == roleId).ExecuteCommandAsync(); };
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "没有查看", false);
    Check(logs.Events.Last().Contains("access-revoked"), "permission revocation audited before response");
    mock.BeforeReturn = null; await GrantAsync();
    await db.Updateable<ErpPurchaseOrder>().SetColumns(x => x.Revision == 4).Where(x => x.Id == orderId).ExecuteCommandAsync();
    Check((await service.AskAsync(userId, orgId, orderId, Input())).Source.Revision == 4, "each question reads latest revision");
    foreach (var invalid in new[] { "not json", "{\"answer\":\"x\",\"sourceIds\":[\"foreign-order\"]}",
        "{\"answer\":\"x\",\"sourceIds\":[]}", "{\"answer\":\"\",\"sourceIds\":[\"purchase-order\"]}",
        "{\"answer\":\"x\",\"sourceIds\":[\"purchase-order\"],\"actions\":[\"delete\"]}" })
    {
        mock.Content = invalid;
        await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "格式或来源", false);
    }
    mock.Content = ModelStub.Valid; mock.FinishReason = "length";
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "未完整生成", false); mock.FinishReason = "stop";
    using (var canceled = new CancellationTokenSource())
    {
        canceled.Cancel(); var calls = mock.Calls;
        try { await service.AskAsync(userId, orgId, orderId, Input(), canceled.Token); throw new InvalidOperationException(); }
        catch (OperationCanceledException) { Check(mock.Calls == calls, "pre-canceled call skips model"); }
    }
    var extraItems = Enumerable.Range(2, 20).Select(line => new ErpPurchaseOrderItem { Id = Guid.NewGuid(), OrderId = orderId,
        LineNo = line, MaterialName = "合成物料", MaterialId = Guid.NewGuid(), UomId = Guid.NewGuid(), OrderedQty = 1 }).ToList();
    await db.Insertable(extraItems).ExecuteCommandAsync();
    await RejectAsync(() => service.AskAsync(userId, orgId, orderId, Input()), "上下文范围");
    await db.Deleteable<ErpPurchaseOrderItem>().Where(x => x.OrderId == orderId && x.LineNo > 1).ExecuteCommandAsync();

    var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = [] });
    builder.WebHost.UseUrls("http://127.0.0.1:0"); builder.Logging.ClearProviders();
    builder.Services.AddSingleton(service);
    builder.Services.AddControllers().AddApplicationPart(typeof(ErpPurchaseAssistantAdminController).Assembly);
    builder.Services.AddAuthentication("test").AddScheme<AuthenticationSchemeOptions, TestAuthHandler>("test", _ => { });
    builder.Services.AddAuthorization();
    await using (var app = builder.Build())
    {
        app.UseAuthentication(); app.UseAuthorization(); app.MapControllers(); await app.StartAsync();
        var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        using var client = new HttpClient { BaseAddress = new Uri(address) };
        var endpoint = $"/api/v1/admin/erp/purchase-orders/{orderId}/assistant";
        Task<HttpResponseMessage> PostAsync(string payload = "{\"question\":\"概括订单\"}") => client.PostAsync(endpoint, new StringContent(payload, Encoding.UTF8, "application/json"));
        Check((await PostAsync()).StatusCode == HttpStatusCode.Unauthorized, "HTTP anonymous rejected");
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString()); client.DefaultRequestHeaders.Add("X-Test-Org", orgId.ToString());
        Check((await PostAsync()).StatusCode == HttpStatusCode.Forbidden, "HTTP public identity rejected");
        client.DefaultRequestHeaders.Add("X-Test-Platform", "internal");
        using var response = await PostAsync();
        Check(response.IsSuccessStatusCode, "HTTP authenticated internal route resolves service");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Check(body.RootElement.GetProperty("success").GetBoolean() && body.RootElement.GetProperty("data").GetProperty("source").GetProperty("revision").GetInt32() == 4, "HTTP envelope with source version");
        Check((await PostAsync("{\"question\":\"q\",\"orgId\":\"forged\"}")).StatusCode == HttpStatusCode.BadRequest, "HTTP cannot supply organization context");
        Check((await PostAsync("{\"question\":\"q\",\"modelCode\":\"INVALID ROUTE\"}")).StatusCode == HttpStatusCode.BadRequest, "HTTP invalid model code rejected by input validation");
        Check(typeof(ErpPurchaseAssistantAdminController).GetCustomAttributes(typeof(AuthorizeAttribute), true).Length == 1, "controller authentication metadata");
        await app.StopAsync();
    }

    // A23-04 专项测试：采购业务样板 (ErpPurchaseOrderGetAiTool) 在通用 AI 工作台的端到端受控闭环
    stage = "workbench purchase tool fixtures";

    var assistantId = Guid.NewGuid();
    await db.Insertable(new AiAssistant
    {
        Id = assistantId,
        Code = "erp.purchase_assistant",
        Name = "采购业务助手",
        ModelRouteCode = "general.fast",
        MaxDataLevel = "CONFIDENTIAL",
        MaxToolRounds = 1,
        AllowedToolCodes = [ErpPurchaseOrderGetAiTool.Code],
        Enabled = true,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();

    var assistantGrantId = Guid.NewGuid();
    await db.Insertable(new AiAssistantGrant
    {
        Id = assistantGrantId,
        AssistantId = assistantId,
        RoleId = roleId,
        OrgId = orgId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();

    stage = "workbench services assembly";
    var workbenchHandler = new StubHandler();
    var workbenchFactory = new StubFactory(workbenchHandler);
    var aiOptions = Options.Create(new AiOptions());
    using var requestGate = new AiRequestGate();
    var chatService = new AiChatService(workbenchFactory, aiOptions, requestGate, NullLogger<AiChatService>.Instance);
    var uow = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var assistantAccess = new AiAssistantAccessService(db);
    var executionAccessor = new AiExecutionContextAccessor();
    var sp = new ServiceCollection().AddSingleton<ISqlSugarClient>(db).BuildServiceProvider();
    var secretProtector = new AiSecretProtector();
    var catalog = new AiRuntimeCatalog(sp, aiOptions, secretProtector, new DiagnosticLogger<AiRuntimeCatalog>());
    var toolAuditRecorder = new AiToolAuditRecorder(sp, NullLogger<AiToolAuditRecorder>.Instance);
    var purchaseTool = new ErpPurchaseOrderGetAiTool(db, permissions, orders);
    var toolRuntimeWorkbench = new AiToolRuntime([purchaseTool], toolAuditRecorder);
    var assistantTools = new AiAssistantToolService(db, assistantAccess, toolRuntimeWorkbench, catalog);
    var conversationService = new AiConversationService(db, uow, assistantAccess, chatService, catalog, aiOptions, executionAccessor, assistantTools);

    stage = "workbench tool discovery check";
    var convId = await conversationService.CreateAsync(userId, orgId, new CreateAiConversationInput { AssistantId = assistantId });
    var discoveryLeaseId = Guid.NewGuid();
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingRequestId == discoveryLeaseId)
        .SetColumns(x => x.GeneratingAt == DateTime.UtcNow)
        .Where(x => x.Id == convId).ExecuteCommandAsync();
    var descriptors = await assistantTools.GetAvailableDescriptorsAsync(userId, orgId, convId, discoveryLeaseId);
    Check(descriptors.Count == 1
        && descriptors[0].Code == ErpPurchaseOrderGetAiTool.Code
        && descriptors[0].DataLevel == "CONFIDENTIAL"
        && descriptors[0].IsReadOnly,
        "workbench discovers registered erp.purchase_order.get tool with CONFIDENTIAL data level");
    await db.Updateable<AiConversation>()
        .SetColumns(x => x.GeneratingRequestId == null)
        .SetColumns(x => x.GeneratingAt == null)
        .Where(x => x.Id == convId).ExecuteCommandAsync();

    stage = "workbench single turn purchase order tool calling";
    workbenchHandler.ReceivedPayloads.Clear();
    var round1OllamaToolChunk = $"{{\"message\":{{\"tool_calls\":[{{\"function\":{{\"name\":\"{ErpPurchaseOrderGetAiTool.Code}\",\"arguments\":{{\"orderId\":\"{orderId}\"}}}}}}]}},\"done\":false}}\n{{\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":20,\"eval_count\":5}}\n";
    var round2OllamaTextChunk = "{\"message\":{\"content\":\"采购订单 PO-AI-001 处于 OPEN 状态，向合成供应商订购了 12 个合成螺栓。\"},\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":35,\"eval_count\":15}\n";

    workbenchHandler.ResponseProvider = _ =>
    {
        var p = workbenchHandler.ReceivedPayloads.LastOrDefault() ?? "";
        if (p.Contains("\"role\":\"tool\"")) return round2OllamaTextChunk;
        return round1OllamaToolChunk;
    };

    var workbenchEvents = new List<AiConversationStreamEvent>();
    await foreach (var streamEvent in conversationService.SendAsync(userId, orgId, convId, new SendAiConversationInput
    {
        ClientMessageId = Guid.NewGuid(),
        Content = "查询采购订单详情"
    }))
    {
        workbenchEvents.Add(streamEvent);
    }

    var deltas = workbenchEvents.Where(x => x.Event == "content.delta").ToList();
    var completed = workbenchEvents.FirstOrDefault(x => x.Event == "message.completed");
    var assistantMsg = await db.Queryable<AiMessage>().Where(x => x.ConversationId == convId && x.Role == "assistant").FirstAsync();

    Check(deltas.Count == 1 && deltas[0].Data.ToString()!.Contains("PO-AI-001") && completed != null
        && assistantMsg.Status == "completed" && assistantMsg.Content.Contains("PO-AI-001")
        && (await db.Queryable<AiConversation>().Where(x => x.Id == convId).FirstAsync()).GeneratingAt == null,
        "workbench single turn purchase order tool calling produces grounded answer and releases generation lease");

    var p0 = workbenchHandler.ReceivedPayloads[0];
    var p1 = workbenchHandler.ReceivedPayloads[1];
    var c0 = workbenchHandler.ReceivedPayloads.Count == 2;
    var c1 = p0.Contains(ErpPurchaseOrderGetAiTool.Code);
    var c2 = p1.Contains("\"role\":\"tool\"");
    var c3 = p1.Contains("PO-AI-001");
    var c4 = p1.Contains("u5408");
    var c5 = p1.Contains("12");
    var c6 = !p1.Contains("987654321");
    var c7 = !p1.Contains("0.13");
    var c8 = !p1.Contains("SECRET-REMARK");
    var c9 = !p1.Contains("SECRET-REASON");
    Check(c0 && c1 && c2 && c3 && c4 && c5 && c6 && c7 && c8 && c9,
        "workbench passes purchase order facts in round 2 while strictly excluding price tax and secret remarks");

    stage = "workbench purchase tool stale source revision revalidation defense";
    workbenchHandler.ReceivedPayloads.Clear();
    workbenchHandler.ResponseProvider = _ =>
    {
        var p = workbenchHandler.ReceivedPayloads.LastOrDefault() ?? "";
        if (p.Contains("\"role\":\"tool\""))
        {
            // 外部并发事务修改采购订单，导致 Revision 从 4 变为 6
            db.Updateable<ErpPurchaseOrder>().SetColumns(x => x.Revision == 6).Where(x => x.Id == orderId).ExecuteCommand();
            return round2OllamaTextChunk;
        }
        return round1OllamaToolChunk;
    };

    var staleEvents = new List<AiConversationStreamEvent>();
    var staleRejected = false;
    try
    {
        await foreach (var streamEvent in conversationService.SendAsync(userId, orgId, convId, new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(),
            Content = "再次查询采购订单"
        }))
        {
            staleEvents.Add(streamEvent);
        }
    }
    catch (UserFriendlyException ex) when (ex.Message.Contains("业务数据已变化"))
    {
        staleRejected = true;
    }

    // 恢复采购订单 Revision 为 4
    await db.Updateable<ErpPurchaseOrder>().SetColumns(x => x.Revision == 4).Where(x => x.Id == orderId).ExecuteCommandAsync();

    var staleAssistantMsg = await db.Queryable<AiMessage>()
        .Where(x => x.ConversationId == convId && x.Role == "assistant")
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).FirstAsync();

    Check(staleRejected
        && staleEvents.All(x => x.Event != "content.delta")
        && staleAssistantMsg.Status == "failed"
        && (await db.Queryable<AiConversation>().Where(x => x.Id == convId).FirstAsync()).GeneratingAt == null,
        "workbench purchase order tool revalidation suppresses delta and releases lease when order revision changes");

    stage = "workbench purchase tool cross-organization defense";
    workbenchHandler.ReceivedPayloads.Clear();
    var round1ForeignOrderChunk = $"{{\"message\":{{\"tool_calls\":[{{\"function\":{{\"name\":\"{ErpPurchaseOrderGetAiTool.Code}\",\"arguments\":{{\"orderId\":\"{foreignOrderId}\"}}}}}}]}},\"done\":false}}\n{{\"done\":true,\"done_reason\":\"stop\",\"prompt_eval_count\":20,\"eval_count\":5}}\n";
    workbenchHandler.ResponseProvider = _ => round1ForeignOrderChunk;

    var crossOrgEvents = new List<AiConversationStreamEvent>();
    var crossOrgRejected = false;
    try
    {
        await foreach (var streamEvent in conversationService.SendAsync(userId, orgId, convId, new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(),
            Content = "尝试查询其他组织的采购订单"
        }))
        {
            crossOrgEvents.Add(streamEvent);
        }
    }
    catch (UserFriendlyException ex) when (ex.Message.Contains("不存在或无法查看"))
    {
        crossOrgRejected = true;
    }

    var crossOrgAssistantMsg = await db.Queryable<AiMessage>()
        .Where(x => x.ConversationId == convId && x.Role == "assistant")
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).FirstAsync();

    Check(crossOrgRejected
        && crossOrgEvents.All(x => x.Event != "content.delta")
        && crossOrgAssistantMsg.Status == "failed"
        && (await db.Queryable<AiConversation>().Where(x => x.Id == convId).FirstAsync()).GeneratingAt == null,
        "workbench purchase order tool rejects cross-organization order access");

    stage = "workbench purchase tool revoked permission defense";
    await db.Deleteable<SRolePerm>().Where(x => x.RoleId == roleId).ExecuteCommandAsync();
    workbenchHandler.ReceivedPayloads.Clear();
    workbenchHandler.ResponseProvider = _ => round1OllamaToolChunk;

    var revokedEvents = new List<AiConversationStreamEvent>();
    var revokedRejected = false;
    try
    {
        await foreach (var streamEvent in conversationService.SendAsync(userId, orgId, convId, new SendAiConversationInput
        {
            ClientMessageId = Guid.NewGuid(),
            Content = "无权限查询采购订单"
        }))
        {
            revokedEvents.Add(streamEvent);
        }
    }
    catch (UserFriendlyException ex) when (ex.Message.Contains("没有查看"))
    {
        revokedRejected = true;
    }

    await GrantAsync();

    var revokedAssistantMsg = await db.Queryable<AiMessage>()
        .Where(x => x.ConversationId == convId && x.Role == "assistant")
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).FirstAsync();

    Check(revokedRejected
        && revokedEvents.All(x => x.Event != "content.delta")
        && revokedAssistantMsg.Status == "failed"
        && (await db.Queryable<AiConversation>().Where(x => x.Id == convId).FirstAsync()).GeneratingAt == null,
        "workbench purchase order tool rejects invocation when user permission is revoked");

    workbenchHandler.ResponseProvider = null;

    if (args.Contains("--local"))
    {
        using var gate = new AiRequestGate();
        var runtime = new AiChatService(new RealFactory(), Options.Create(new AiOptions()), gate, NullLogger<AiChatService>.Instance);
        var realService = new ErpPurchaseAssistantAppService(toolRuntime, routePolicy, runtime, logs);
        var local = await realService.AskAsync(userId, orgId, orderId, Input("当前数据能否确认实际收货？请说明缺少什么。"));
        Check(local.Source.Revision == 4 && local.ModelCode == "general.fast" && local.InputTokens > 0, "real local model returns grounded business envelope");
        Check(local.Answer.Contains("收货") && (local.Answer.Contains("无法") || local.Answer.Contains("不能") || local.Answer.Contains("缺少")), "real local sample acknowledges missing receipt evidence");
        Console.WriteLine("LOCAL SAMPLE " + local.Answer);
    }
    Console.WriteLine($"PASS {checks} AI business and workbench checks; isolated schema only");
    return 0;
}
catch (Exception exception) { Console.Error.WriteLine($"FAIL stage={stage} type={exception.GetType().Name} message={exception.Message}\n{exception.StackTrace}"); return 1; }
finally
{
    Environment.SetEnvironmentVariable("ASTER_AI_SECRET_KEY", originalSecretKey);
    if (admin != null)
    {
        if (schema != null) { await using var drop = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin); await drop.ExecuteNonQueryAsync(); }
        await admin.DisposeAsync();
    }
}

sealed class ModelStub : IAiGroundedChatService
{
    public const string Valid = "{\"answer\":\"ANSWER-PRIVATE\",\"sourceIds\":[\"purchase-order\"]}";
    public string Content = Valid; public string FinishReason = "stop"; public int Calls;
    public AiGroundedChatRequest? Last; public Func<Task>? BeforeReturn;
    public async Task<AiChatResultDto> GenerateAsync(AiGroundedChatRequest request, CancellationToken cancellationToken = default)
    {
        if (request.ModelCode == "external.deepseek") throw new UserFriendlyException("该场景仅支持受控本地模型。");
        cancellationToken.ThrowIfCancellationRequested(); Calls++; Last = request;
        if (BeforeReturn != null) await BeforeReturn();
        return new(request.ModelCode, Content, 100, 10, FinishReason, 1);
    }
}
sealed class TestRoutePolicy : IAiModelRoutePolicy
{
    public Task ValidateAsync(string modelCode, string dataLevel, bool requireLocal, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (requireLocal && modelCode == "external.deepseek")
            throw new UserFriendlyException("该场景仅支持受控本地模型。");
        return Task.CompletedTask;
    }
}
sealed class CaptureLogger : ILogger<ErpPurchaseAssistantAppService>
{
    public List<string> Events { get; } = [];
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel logLevel) => true;
    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) => Events.Add(formatter(state, exception));
}
sealed class RealFactory : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = Timeout.InfiniteTimeSpan };
}
sealed class TestAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger,
    System.Text.Encodings.Web.UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue("X-Test-User", out var user)) return Task.FromResult(AuthenticateResult.NoResult());
        var claims = new[] { new Claim("Uid", user.ToString()), new Claim("OrgId", Request.Headers["X-Test-Org"].ToString()),
            new Claim("Platform", Request.Headers["X-Test-Platform"].ToString()) };
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity(claims, "test")), "test")));
    }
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

sealed class StubFactory(StubHandler handler) : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(handler, false) { Timeout = Timeout.InfiniteTimeSpan };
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
