using System.Text.Json;
using System.Net;
using System.Text;
using System.Security.Claims;
using Hui.Core.AI;
using Hui.Core.Chat;
using Hui.Core.Chat.Admin;
using Hui.Core.Chat.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Social.Entities;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Hosting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Hui.Core.Chat.Controllers;
using Hui.Core.Chat.Admin.Controllers;
using Volo.Abp.EventBus.Local;
using Volo.Abp.Modularity;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Autofac;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var checks = 0;
var stage = "setup";
NpgsqlConnection? admin = null;
string? schema = null;
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_CHAT_AI_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json")));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    schema = "chat_ai_test_" + Guid.NewGuid().ToString("N");
    admin = new(settings.ConnectionString); await admin.OpenAsync();
    await using (var command = new NpgsqlCommand($"create schema {schema}", admin)) await command.ExecuteNonQueryAsync();
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString, DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    db.Aop.OnExecutingChangeSql = (sql, parameters) =>
    {
        foreach (var parameter in parameters ?? [])
            if (parameter.Value is DateTime timestamp)
                parameter.Value = timestamp.Kind == DateTimeKind.Local ? timestamp.ToUniversalTime() : DateTime.SpecifyKind(timestamp, DateTimeKind.Utc);
        return new KeyValuePair<string, SugarParameter[]>(sql, parameters ?? []);
    };
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(SUserRole), typeof(SRole), typeof(SRolePerm), typeof(SRoleFixed), typeof(SFixedRole), typeof(ChatSession), typeof(ChatMember), typeof(ChatMessage), typeof(SocialBlock));
    await db.Ado.ExecuteCommandAsync("alter table chat_message drop column is_ai_generated, drop column ai_model_code");
    await db.Ado.ExecuteCommandAsync(await File.ReadAllTextAsync("Core/sql/122_chat_ai_roles.sql"));
    var human = Guid.NewGuid(); var bot = Guid.NewGuid(); var stranger = Guid.NewGuid(); var role = Guid.NewGuid();
    foreach (var id in new[] { human, bot, stranger })
        await db.Insertable(new SUser { Id = id, Account = id.ToString("N"), LoginName = id.ToString("N"), State = 1, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SRole { Id = role, Name = "fixture", Code = "fixture", Enabled = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = human, RoleId = role, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SRolePerm { RoleId = role, PermCode = ChatAiUserService.PermissionCode, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var enabled = Options.Create(new ChatAiOptions { Enabled = true }); var model = new ModelStub();
    var queue = new ChatAiQueue(db, enabled, model);
    var uow = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var eventBuilder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = [] });
    eventBuilder.Host.UseAutofac();
    eventBuilder.Logging.ClearProviders();
    await eventBuilder.AddApplicationAsync<ChatEventTestModule>();
    var notifierRegistrations = eventBuilder.Services.Count(x => x.ServiceType == typeof(IChatNotifier));
    var notifications = new Notifier(uow);
    eventBuilder.Services.AddSingleton<IChatNotifier>(notifications);
    await using var eventHost = eventBuilder.Build();
    await eventHost.InitializeApplicationAsync();
    var eventBus = eventHost.Services.GetRequiredService<ILocalEventBus>();
    var wakeup = eventHost.Services.GetRequiredService<ChatAiWakeup>();
    var sentEvents = new List<ChatMessageSentEvent>();
    using var observer = eventBus.Subscribe<ChatMessageSentEvent>(eventData => { sentEvents.Add(eventData); return Task.CompletedTask; });
    var chat = new ChatService(db, uow, notifications, new Presence(), null!, eventBus, NullLogger<ChatService>.Instance, queue);
    var processor = new ChatAiProcessor(queue, db, model, chat, Options.Create(new AiOptions()), NullLogger<ChatAiProcessor>.Instance);
    var configs = new ChatAiUserService(db, uow, new UserPermissionService(db), enabled, model);
    void Check(bool result, string label) { stage = label; if (!result) throw new InvalidOperationException(label); checks++; Console.WriteLine("PASS " + label); }
    async Task Reject(Func<Task> action, string label) { try { await action(); throw new InvalidOperationException("Expected rejection"); } catch (UserFriendlyException) { Check(true, label); } }
    await UnitOfWorkAsyncChecks.RunAsync(Check);
    var isolatedWakeup = new ChatAiWakeup();
    for (var index = 0; index < 100; index++) isolatedWakeup.Signal();
    using (var wakeDeadline = new CancellationTokenSource(TimeSpan.FromSeconds(1)))
        await isolatedWakeup.WaitAsync(wakeDeadline.Token);
    using (var wakeDeadline = new CancellationTokenSource(TimeSpan.FromMilliseconds(100)))
    {
        try { await isolatedWakeup.WaitAsync(wakeDeadline.Token); throw new InvalidOperationException("burst did not coalesce"); }
        catch (OperationCanceledException) when (wakeDeadline.IsCancellationRequested) { }
    }
    Check(true, "wakeup coalesces burst and propagates worker cancellation");
    isolatedWakeup.Signal();
    using (var wakeDeadline = new CancellationTokenSource(TimeSpan.FromSeconds(1)))
        await isolatedWakeup.WaitAsync(wakeDeadline.Token);
    Check(true, "canceled wait does not consume a subsequent wakeup");
    Check(notifierRegistrations == 1, "SignalR notifier conventionally registered exactly once");
    Check(eventBuilder.Services.Count(x => x.ServiceType == typeof(IAiChatService)) == 1
        && eventBuilder.Services.Count(x => x.ServiceType == typeof(IAiGroundedChatService)) == 1
        && eventBuilder.Services.Count(x => x.ServiceType == typeof(IAiPersonaChatService)) == 1
        && eventBuilder.Services.Count(x => x.ServiceType == typeof(AiRequestGate)) == 1
        && eventHost.Services.GetRequiredService<IAiChatService>() is AiChatService
        && eventHost.Services.GetRequiredService<IAiGroundedChatService>() is AiChatService
        && eventHost.Services.GetRequiredService<IAiPersonaChatService>() is AiChatService, "all AI interfaces resolve through ABP automatic registration");
    using (var firstScope = eventHost.Services.CreateScope())
    using (var secondScope = eventHost.Services.CreateScope())
    {
        Check(ReferenceEquals(firstScope.ServiceProvider.GetRequiredService<AiRequestGate>(), secondScope.ServiceProvider.GetRequiredService<AiRequestGate>()), "automatic registration preserves global model gate singleton");
        Check(ReferenceEquals(firstScope.ServiceProvider.GetRequiredService<IChatPresenceTracker>(), secondScope.ServiceProvider.GetRequiredService<IChatPresenceTracker>()), "automatic registration preserves presence singleton");
    }
    var profile = await configs.GetAsync(bot, human);
    Check(!profile.Enabled && profile.Revision == 0, "ordinary user is not AI by default");
    await Reject(() => configs.SaveAsync(bot, new(), stranger), "configuration requires independent permission");
    profile = await configs.SaveAsync(bot, new() { Enabled = true, Persona = "你是合成测试助手。", Revision = 0 }, human);
    Check(profile.Enabled && profile.Revision == 1, "designated account persona saved");
    await Reject(() => configs.SaveAsync(bot, new() { Revision = 0 }, human), "stale configuration rejected");
    var session = await chat.CreatePrivateAsync(human, bot);
    await Reject(() => queue.GetStateAsync(session, stranger), "nonmember cannot read AI status");
    var first = await chat.SendAsync(session, new() { Content = "测试问题一" }, human);
    Check(!first.IsAiGenerated && await db.Queryable<ChatAiReplyJob>().CountAsync() == 1, "human message and durable job saved");
    Check(model.Calls == 0, "send does not wait for model");
    Check(sentEvents.Count == 1 && sentEvents[0].Message.Id == first.Id && sentEvents[0].AiReplyQueued, "send publishes typed event with durable AI work after commit");
    Check(notifications.Created == 1 && !notifications.SawActiveTransaction, "automatically discovered notification handler runs after commit");
    using (var wakeDeadline = new CancellationTokenSource(TimeSpan.FromSeconds(1)))
        await wakeup.WaitAsync(wakeDeadline.Token);
    Check(true, "automatically discovered AI handler immediately wakes worker");
    await queue.SetModelAsync(session, human, "general.smart");
    Check((await queue.GetStateAsync(session, human)).ModelCode == "general.smart", "session model preference updated");
    Check((await db.Queryable<ChatAiReplyJob>().FirstAsync()).ModelCode == "general.fast", "queued message preserves model snapshot");
    await Reject(() => queue.SetModelAsync(session, human, "external.deepseek"), "private chat rejects external model");
    await processor.ProcessOneAsync(default);
    var reply = await db.Queryable<ChatMessage>().Where(x => x.IsAiGenerated).FirstAsync();
    var completed = await db.Queryable<ChatAiReplyJob>().FirstAsync();
    Check(reply.SenderId == bot && reply.ReplyMessageId == first.Id && reply.Sequence == 2 && reply.AiModelCode == "general.fast", "AI reply identity source sequence and model");
    Check(completed.State == "done" && completed.ReplyMessageId == reply.Id, "job completion and reply committed together");
    Check(await db.Queryable<ChatAiReplyJob>().CountAsync() == 1 && !await processor.ProcessOneAsync(default), "AI reply neither loops nor duplicates");
    var second = await chat.SendAsync(session, new() { Content = "第二个问题" }, human);
    var claimed = await queue.ClaimAsync();
    Check(claimed?.ModelCode == "general.smart" && claimed.Attempts == 1, "new message uses switched model and lease");
    Check(await queue.ClaimAsync() == null, "active lease prevents duplicate processing");
    await queue.ReleaseAsync(claimed!, false, "fixture_failure", true);
    await queue.RetryAsync(session, human, second.Id);
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == second.Id).FirstAsync()).Attempts == 0, "failed reply retry resets attempts");
    model.Fail = true; await processor.ProcessOneAsync(default); model.Fail = false;
    var retrying = await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == second.Id).FirstAsync();
    Check(retrying.State == "pending" && retrying.Attempts == 1 && retrying.FailureCode == "generation_failed", "model failure leaves original message and schedules backoff");
    await db.Updateable<ChatAiReplyJob>().SetColumns(x => x.NextAttemptAt == DateTime.UtcNow.AddSeconds(-1)).Where(x => x.SourceMessageId == second.Id).ExecuteCommandAsync();
    await chat.RecallAsync(session, second.Id, human);
    await processor.ProcessOneAsync(default);
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == second.Id).FirstAsync()).State == "canceled", "recalled message cancels generation");
    var third = await chat.SendAsync(session, new() { Content = "第三个问题" }, human);
    await configs.SaveAsync(bot, new() { Enabled = true, Revision = 1, Persona = "新的人设" }, human);
    await processor.ProcessOneAsync(default);
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == third.Id).FirstAsync()).State == "canceled", "changed persona cancels old pending work");
    var fourth = await chat.SendAsync(session, new() { Content = "第四个问题" }, human);
    var lease = await queue.ClaimAsync();
    await db.Updateable<ChatAiReplyJob>().SetColumns(x => x.LeaseUntil == DateTime.UtcNow.AddSeconds(-1)).Where(x => x.SourceMessageId == fourth.Id).ExecuteCommandAsync();
    var recovered = await queue.ClaimAsync();
    Check(recovered?.LeaseId != lease?.LeaseId && recovered?.Attempts == 2, "expired lease recovered after restart");
    await queue.ReleaseAsync(lease!, true, "stale_release");
    var activeRecovered = await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == fourth.Id).FirstAsync();
    Check(activeRecovered.State == "running" && activeRecovered.LeaseId == recovered!.LeaseId, "stale worker release cannot cancel recovered lease");
    var sequenceBefore = (await db.Queryable<ChatSession>().Where(x => x.Id == session).FirstAsync()).NextSequence;
    await Reject(async () => await (Task)typeof(ChatService).GetMethod("SendAiReplyAsync", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!
        .Invoke(chat, [lease!, "旧租约回复"] )!, "stale worker cannot commit a reply");
    Check((await db.Queryable<ChatSession>().Where(x => x.Id == session).FirstAsync()).NextSequence == sequenceBefore, "rejected completion rolls back session sequence");
    await queue.ReleaseAsync(recovered!, true, "fixture_end");
    var regular = await chat.CreatePrivateAsync(human, stranger);
    await chat.SendAsync(regular, new() { Content = "普通私聊" }, human);
    Check(!await db.Queryable<ChatAiReplyJob>().AnyAsync(x => x.SessionId == regular), "ordinary private chat unaffected");
    var fifth = await chat.SendAsync(session, new() { Content = "第五个问题" }, human);
    model.BeforeReturn = async () => { await configs.SaveAsync(bot, new() { Enabled = false, Revision = 2, Persona = "已关闭" }, human); };
    await processor.ProcessOneAsync(default); model.BeforeReturn = null;
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == fifth.Id).FirstAsync()).State == "canceled", "configuration changed during generation prevents reply commit");
    Check(await db.Queryable<ChatMessage>().CountAsync(x => x.IsAiGenerated) == 1, "canceled work did not emit extra AI replies");
    var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = [] });
    builder.WebHost.UseUrls("http://127.0.0.1:0"); builder.Logging.ClearProviders();
    builder.Services.AddSingleton(queue); builder.Services.AddSingleton(configs);
    builder.Services.AddControllers().AddApplicationPart(typeof(ChatAiController).Assembly).AddApplicationPart(typeof(ChatAiUserAdminController).Assembly);
    builder.Services.AddAuthentication("test").AddScheme<AuthenticationSchemeOptions, TestAuth>("test", _ => { });
    builder.Services.AddAuthorization();
    await using (var app = builder.Build())
    {
        app.UseAuthentication(); app.UseAuthorization(); app.MapControllers(); await app.StartAsync();
        var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        using var client = new HttpClient { BaseAddress = new Uri(address) };
        var endpoint = $"/api/v1/chat/sessions/{session}/ai";
        Check((await client.GetAsync(endpoint)).StatusCode == HttpStatusCode.Unauthorized, "HTTP private status requires authentication");
        client.DefaultRequestHeaders.Add("X-Test-User", human.ToString());
        using var statusResponse = await client.GetAsync(endpoint);
        Check(statusResponse.IsSuccessStatusCode, "HTTP private status route resolves service");
        using var envelope = JsonDocument.Parse(await statusResponse.Content.ReadAsStringAsync());
        Check(envelope.RootElement.GetProperty("success").GetBoolean(), "HTTP private status response envelope");
        Check((await client.PutAsync(endpoint + "/model", new StringContent("{\"modelCode\":\"external.deepseek\"}", Encoding.UTF8, "application/json"))).StatusCode == HttpStatusCode.BadRequest, "HTTP external private model rejected");
        Check((await client.GetAsync($"/api/v1/admin/chat/ai-users/{bot}")).IsSuccessStatusCode, "HTTP admin config route resolves service");
        Check((await client.GetAsync("/api/v1/admin/chat/ai-models")).IsSuccessStatusCode, "HTTP admin local model route");
        Check((await client.PutAsync($"/api/v1/admin/chat/ai-users/{bot}", new StringContent("{\"persona\":\"\",\"revision\":3}", Encoding.UTF8, "application/json"))).StatusCode == HttpStatusCode.BadRequest, "HTTP admin empty persona rejected");
        await app.StopAsync();
    }
    if (args.Contains("--local"))
    {
        stage = "real local model";
        var native = new AiChatService(new ClientFactory(), Options.Create(new AiOptions()), new AiRequestGate(), NullLogger<AiChatService>.Instance);
        var states = await native.GetModelStatesAsync();
        Check(states.Where(x => !x.IsExternal).All(x => x.Available == true), "both downloaded local models detected");
        await configs.SaveAsync(bot, new() { Enabled = true, Revision = 3, Persona = "你是测试机器人，用简短中文回答。" }, human);
        await queue.SetModelAsync(session, human, "general.fast");
        var localSource = await chat.SendAsync(session, new() { Content = "请用一句话问候我。" }, human);
        await new ChatAiProcessor(queue, db, native, chat, Options.Create(new AiOptions()), NullLogger<ChatAiProcessor>.Instance).ProcessOneAsync(default);
        var localJob = await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == localSource.Id).FirstAsync();
        Check(localJob.State == "done" && localJob.ReplyMessageId.HasValue, "real qwen3 8B private chat generation committed");
    }
    var configNow = await configs.GetAsync(bot, human);
    if (!configNow.Enabled) await configs.SaveAsync(bot, new() { Enabled = true, Revision = configNow.Revision, Persona = "合成测试助手" }, human);
    var blockedSource = await chat.SendAsync(session, new() { Content = "拉黑前发送" }, human);
    await db.Insertable(new SocialBlock { UserId = human, BlockedUserId = bot, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var beforeBlocked = model.Calls; await processor.ProcessOneAsync(default);
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == blockedSource.Id).FirstAsync()).State == "canceled" && model.Calls == beforeBlocked, "new block cancels queued AI work before model");
    await db.Deleteable<SocialBlock>().ExecuteCommandAsync();
    var disabledSource = await chat.SendAsync(session, new() { Content = "停用前发送" }, human);
    await db.Updateable<SUser>().SetColumns(x => x.State == 0).Where(x => x.Id == bot).ExecuteCommandAsync();
    var eventsBeforeRollback = sentEvents.Count;
    var messagesBeforeRollback = await db.Queryable<ChatMessage>().CountAsync();
    await Reject(() => chat.SendAsync(session, new() { Content = "应该回滚的消息" }, human), "transactional AI validation failure rejects send");
    Check(sentEvents.Count == eventsBeforeRollback && await db.Queryable<ChatMessage>().CountAsync() == messagesBeforeRollback, "rollback publishes no event and persists no message");
    await processor.ProcessOneAsync(default);
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == disabledSource.Id).FirstAsync()).State == "canceled", "disabled bot prevents reply");
    await db.Updateable<SUser>().SetColumns(x => x.State == 1).Where(x => x.Id == bot).ExecuteCommandAsync();
    var group = await chat.CreateGroupAsync(new() { Name = "合成群聊", MemberIds = [bot] }, human);
    await chat.SendAsync(group, new() { Content = "群聊不自动回复" }, human);
    Check(!await db.Queryable<ChatAiReplyJob>().AnyAsync(x => x.SessionId == group), "group messages do not trigger AI persona");
    var botsConfig = await configs.SaveAsync(stranger, new() { Enabled = true, Revision = 0, Persona = "第二个机器人" }, human);
    var botSession = await chat.CreatePrivateAsync(bot, stranger);
    await chat.SendAsync(botSession, new() { Content = "机器人之间不触发" }, bot);
    Check(!await db.Queryable<ChatAiReplyJob>().AnyAsync(x => x.SessionId == botSession), "two AI accounts cannot trigger reply loop");
    Check(!(await new ChatAiQueue(db, Options.Create(new ChatAiOptions()), model).GetStateAsync(session, human)).RuntimeEnabled, "global disabled state skips AI generation");
    notifications.FailCreated = true;
    var sessionsBeforeFailure = notifications.SessionChanges;
    var accepted = await chat.SendAsync(regular, new() { Content = "推送失败但消息已保存" }, human);
    Check(await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == accepted.Id) && notifications.SessionChanges == sessionsBeforeFailure + 1, "push failure preserves send success and still notifies session");
    notifications.FailCreated = false;
    using (eventBus.Subscribe<ChatMessageSentEvent>(_ => throw new InvalidOperationException("synthetic subscriber failure")))
    {
        var durable = await chat.SendAsync(regular, new() { Content = "订阅失败但消息已保存" }, human);
        Check(await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == durable.Id), "failed postcommit subscriber cannot turn persisted send into failure");
    }
    var recalledBefore = notifications.Recalled;
    await chat.RecallAsync(regular, accepted.Id, human);
    Check(notifications.Recalled == recalledBefore + 1 && !notifications.SawActiveTransaction, "recalled event automatically dispatches after commit");
    var callbackSteps = new List<string>();
    await uow.BeginAsync();
    uow.OnCommitted(async _ =>
    {
        callbackSteps.Add("outer");
        await uow.BeginAsync();
        uow.OnCommitted(_ => { callbackSteps.Add("inner"); return Task.CompletedTask; });
        await uow.CommitAsync();
    });
    uow.OnCommitted(_ => { callbackSteps.Add("second"); return Task.CompletedTask; });
    await uow.CommitAsync();
    Check(callbackSteps.SequenceEqual(new[] { "outer", "inner", "second" }), "commit callback can open new transaction without corrupting pending callbacks");
    callbackSteps.Clear();
    await uow.BeginAsync();
    uow.OnRollback(async _ => { callbackSteps.Add("rollback"); await uow.BeginAsync(); uow.OnCommitted(_ => { callbackSteps.Add("recovery"); return Task.CompletedTask; }); await uow.CommitAsync(); });
    await uow.RollbackAsync();
    Check(callbackSteps.SequenceEqual(new[] { "rollback", "recovery" }), "rollback callback can commit recovery transaction");
    var disposedMessage = Guid.NewGuid();
    await using (var disposalUnit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance))
    {
        await disposalUnit.BeginAsync();
        await db.Insertable(new ChatMessage { Id = disposedMessage, SessionId = regular, SenderId = human,
            MessageType = ChatMessageTypes.Text, Content = "dispose rollback fixture", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    }
    Check(!await db.Queryable<ChatMessage>().AnyAsync(x => x.Id == disposedMessage), "async disposal rolls back uncommitted PostgreSQL write");
    await db.Ado.ExecuteCommandAsync("alter table chat_message alter column content type text");
    for (var index = 0; index < 14; index++) await chat.SendAsync(session, new() { Content = new string('文', 100) }, human);
    var contextSource = await chat.SendAsync(session, new() { Content = "最后一个问题" }, human);
    await db.Updateable<ChatAiReplyJob>().SetColumns(x => x.State == "canceled").Where(x => x.State == "pending" && x.SourceMessageId != contextSource.Id).ExecuteCommandAsync();
    var bounded = new ChatAiProcessor(queue, db, model, chat, Options.Create(new AiOptions { MaxInputCharacters = 700 }), NullLogger<ChatAiProcessor>.Instance);
    await bounded.ProcessOneAsync(default);
    Check(model.LastMessages.Count <= 3 && model.LastMessages.Last().Content == "最后一个问题" && model.LastMessages.Sum(x => x.Content.Length) < 300, "history cropped within budget and preserves source question");
    Check(model.LastMessages.All(x => x.Content != "普通私聊"), "history excludes other private sessions");
    var oversize = await chat.SendAsync(session, new() { Content = new string('长', 1000) }, human);
    var beforeOversize = model.Calls; await bounded.ProcessOneAsync(default);
    var oversizeJob = await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == oversize.Id).FirstAsync();
    Check(oversizeJob.State == "failed" && oversizeJob.FailureCode == "input_too_long" && model.Calls == beforeOversize, "oversized source fails safely without model call");
    await queue.RetryAsync(session, human, oversize.Id);
    await db.Updateable<ChatAiReplyJob>().SetColumns(x => x.Attempts == 4).Where(x => x.SourceMessageId == oversize.Id).ExecuteCommandAsync();
    model.Fail = true; await processor.ProcessOneAsync(default); model.Fail = false;
    Check((await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == oversize.Id).FirstAsync()).State == "failed", "fifth failed attempt becomes terminal");
    await db.Updateable<ChatAiReplyJob>().SetColumns(x => new ChatAiReplyJob { State = "running", Attempts = 5,
        LeaseId = Guid.NewGuid(), LeaseUntil = DateTime.UtcNow.AddSeconds(-1) })
        .Where(x => x.SourceMessageId == oversize.Id).ExecuteCommandAsync();
    Check(await queue.ClaimAsync() == null
        && (await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == oversize.Id).FirstAsync()).FailureCode == "attempts_exhausted",
        "expired fifth lease becomes terminal without another model call");
    var interruptedSource = await chat.SendAsync(session, new() { Content = "进程停止场景" }, human);
    using (var shutdown = new CancellationTokenSource())
    {
        model.BeforeReturn = () => { shutdown.Cancel(); return Task.CompletedTask; };
        try { await processor.ProcessOneAsync(shutdown.Token); throw new InvalidOperationException("worker cancellation was lost"); }
        catch (OperationCanceledException) when (shutdown.IsCancellationRequested) { }
        finally { model.BeforeReturn = null; }
    }
    var interruptedJob = await db.Queryable<ChatAiReplyJob>().Where(x => x.SourceMessageId == interruptedSource.Id).FirstAsync();
    Check(interruptedJob.State == "pending" && interruptedJob.FailureCode == "interrupted"
        && interruptedJob.LeaseId == null && interruptedJob.ReplyMessageId == null,
        "worker shutdown releases lease for retry and emits no reply");
    await new ChatAdminService(db, uow).DeleteSessionAsync(session);
    Check(!await db.Queryable<ChatAiReplyJob>().AnyAsync(x => x.SessionId == session) && !await db.Queryable<ChatAiSessionSetting>().AnyAsync(x => x.SessionId == session), "deleting session clears AI jobs and model preference");
    Console.WriteLine($"PASS {checks} chat AI checks"); return 0;
}
catch (Exception exception) { Console.Error.WriteLine($"FAIL at {stage}: {exception.GetType().Name}\n{exception.StackTrace}"); return 1; }
finally
{
    if (admin != null) { if (schema != null) { await using var drop = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin); await drop.ExecuteNonQueryAsync(); } await admin.DisposeAsync(); }
}

sealed class ModelStub : IAiPersonaChatService
{
    public int Calls; public bool Fail; public Func<Task>? BeforeReturn;
    public IReadOnlyList<AiChatMessageDto> LastMessages = [];
    public async Task<AiChatResultDto> GenerateAsync(string code, string persona, IReadOnlyList<AiChatMessageDto> messages, CancellationToken token = default)
    { Calls++; LastMessages = messages; if (Fail) throw new UserFriendlyException("fixture failure"); if (BeforeReturn != null) await BeforeReturn(); return new(code, "这是合成测试回复。", 1, 1, "stop", 1); }
    public Task<IReadOnlyList<AiModelStateDto>> GetModelStatesAsync(CancellationToken token = default) => Task.FromResult<IReadOnlyList<AiModelStateDto>>([new("general.fast", "ollama", "qwen3:8b", true, false, true, null), new("general.smart", "ollama", "qwen3:14b", true, false, true, null)]);
}
sealed class ClientFactory : IHttpClientFactory { public HttpClient CreateClient(string name) => new(new HttpClientHandler { AllowAutoRedirect = false }); }
sealed class Notifier(UnitOfWork unitOfWork) : IChatNotifier
{
    public int Created; public int Recalled; public int SessionChanges; public bool FailCreated; public bool SawActiveTransaction;
    public Task MessageCreatedAsync(ChatMessageDto message, CancellationToken token = default) { Created++; SawActiveTransaction |= unitOfWork.IsActive; if (FailCreated) throw new InvalidOperationException("synthetic push failure"); return Task.CompletedTask; }
    public Task MessageRecalledAsync(ChatMessageDto message, CancellationToken token = default) { Recalled++; SawActiveTransaction |= unitOfWork.IsActive; return Task.CompletedTask; }
    public Task SessionChangedAsync(Guid id, IReadOnlyCollection<Guid> users, CancellationToken token = default) { SessionChanges++; SawActiveTransaction |= unitOfWork.IsActive; return Task.CompletedTask; }
}
[DependsOn(typeof(ChatHttpApiModule), typeof(AbpAspNetCoreMvcModule), typeof(AbpAutofacModule))]
public sealed class ChatEventTestModule : AbpModule;
sealed class Presence : IChatPresenceTracker
{
    public void Connected(Guid id, string connection) { } public void Disconnected(string connection) { }
    public void JoinSession(Guid id, string connection, Guid session) { } public void LeaveSession(string connection, Guid session) { }
    public bool IsUserOnline(Guid id) => false; public int GetSessionOnlineCount(Guid id) => 0;
}
sealed class TestAuth(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, System.Text.Encodings.Web.UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync() => Task.FromResult(Request.Headers.TryGetValue("X-Test-User", out var user)
        ? AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(new ClaimsIdentity([new Claim("Uid", user.ToString())], "test")), "test"))
        : AuthenticateResult.NoResult());
}
