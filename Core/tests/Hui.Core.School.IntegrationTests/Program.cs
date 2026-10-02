using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.School;
using Hui.Core.School.Admin;
using Hui.Core.School.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var connectionString = Environment.GetEnvironmentVariable("ASTER_SCHOOL_TEST_CONNECTION");
if (string.IsNullOrWhiteSpace(connectionString))
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    if (File.Exists(secretsPath))
    {
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
        if (secrets.RootElement.TryGetProperty("Database:ConnectionString", out var secret)) connectionString = secret.GetString();
    }
}
if (string.IsNullOrWhiteSpace(connectionString))
{
    Console.Error.WriteLine("No local test connection. Set ASTER_SCHOOL_TEST_CONNECTION or configure Host User Secrets.");
    return 2;
}
var builder = new NpgsqlConnectionStringBuilder(connectionString);
if (builder.Host is not ("localhost" or "127.0.0.1" or "::1") || builder.Database != "aster")
{
    Console.Error.WriteLine("Integration checks require a local aster database.");
    return 2;
}
var schema = "school_award_test_" + IdGenerator.New().ToString("N");
var schemaCreated = false;
await using var adminConnection = new NpgsqlConnection(builder.ConnectionString);
var stage = "connect";
try
{
    await adminConnection.OpenAsync();
    await ExecuteSqlAsync(adminConnection, $"create schema {schema}");
    schemaCreated = true;
    builder.SearchPath = schema;
    using var db = CreateDb(builder.ConnectionString);
    await using var setup = new NpgsqlConnection(builder.ConnectionString);
    await setup.OpenAsync();
    var sqlDirectory = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../sql"));
    stage = "isolated migration";
    foreach (var script in new[] { "057_school_phase1.sql", "065_school_account_binding.sql", "072_school_academic_change.sql", "080_school_award_discipline.sql" })
    {
        var sql = await File.ReadAllTextAsync(Path.Combine(sqlDirectory, script));
        var menuIndex = sql.IndexOf("with menu_data", StringComparison.OrdinalIgnoreCase);
        if (menuIndex >= 0) sql = sql[..menuIndex];
        await ExecuteSqlAsync(setup, sql);
    }
    var schoolId = IdGenerator.New();
    var otherSchoolId = IdGenerator.New();
    var studentId = IdGenerator.New();
    var otherStudentId = IdGenerator.New();
    var userId = IdGenerator.New();
    var otherUserId = IdGenerator.New();
    var operatorId = IdGenerator.New();
    await db.Insertable(new[]
    {
        new SchoolInfo { Id = schoolId, Code = "TEST1", Name = "School One", CreatedAt = DateTime.UtcNow },
        new SchoolInfo { Id = otherSchoolId, Code = "TEST2", Name = "School Two", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        Student(studentId, schoolId, "S001"), Student(otherStudentId, otherSchoolId, "S002")
    }).ExecuteCommandAsync();
    await db.Insertable(new[]
    {
        new SchoolAccountBinding { Id = IdGenerator.New(), UserId = userId, SchoolId = schoolId, SubjectId = studentId, SubjectType = "STUDENT", CreatedAt = DateTime.UtcNow },
        new SchoolAccountBinding { Id = IdGenerator.New(), UserId = otherUserId, SchoolId = otherSchoolId, SubjectId = otherStudentId, SubjectType = "STUDENT", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new SchoolAwardDisciplineAdminService(db, work);
    var portal = new SchoolPortalService(db, work);
    var checks = 0;
    void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException(name);
        checks++;
        Console.WriteLine("PASS " + name);
    }
    stage = "draft creation and student scope";
    CreateSchoolAwardDisciplineInput Draft(Guid school, Guid student) => new()
    {
        SchoolId = school, StudentId = student, RecordType = "DISCIPLINE", Code = "D001",
        Title = "Test discipline", Reason = "Test reason", EffectiveDate = new DateOnly(2026, 10, 2)
    };
    var id = await service.CreateAsync(operatorId, Draft(schoolId, studentId));
    Check((await service.GetListAsync(new() { SchoolId = schoolId })).TotalCount == 1, "admin list and projection");
    Check(await portal.GetStudentAwardDisciplineAsync(userId, id, schoolId) == null, "draft hidden from student");
    Check(await BusinessFailureAsync(() => service.CreateAsync(operatorId, Draft(schoolId, otherStudentId))), "cross-school student rejected");
    Check(await service.GetAsync(otherSchoolId, id) == null, "admin school filter");
    await service.UpdateAsync(id, operatorId, new()
    {
        SchoolId = schoolId, Code = "D001", Title = "Edited discipline", Reason = "Corrected reason",
        EffectiveDate = new DateOnly(2026, 10, 2), ExpectedRevision = 0
    });
    Check((await service.GetAsync(schoolId, id))?.Revision == 1, "draft edit advances revision");
    stage = "publication concurrency";
    var command = new SchoolAwardDisciplineCommandInput { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 1 };
    async Task<SchoolAwardDisciplineCommandResult> ConcurrentPublishAsync()
    {
        using var concurrentDb = CreateDb(builder.ConnectionString);
        await using var concurrentWork = new UnitOfWork(concurrentDb, NullLogger<UnitOfWork>.Instance);
        return await new SchoolAwardDisciplineAdminService(concurrentDb, concurrentWork).PublishAsync(id, operatorId, command);
    }
    var results = await Task.WhenAll(ConcurrentPublishAsync(), ConcurrentPublishAsync());
    Check(results.Count(x => x.Replayed) == 1 && results.All(x => x.Revision == 2), "same publish command applies once concurrently");
    Check((await portal.GetStudentAwardDisciplinesAsync(userId, new() { SchoolId = schoolId })).TotalCount == 1, "published record visible to owner");
    Check(await portal.GetStudentAwardDisciplineAsync(otherUserId, id, otherSchoolId) == null, "other student cannot read record");
    Check(await BusinessFailureAsync(() => portal.GetStudentAwardActionsAsync(otherUserId, id, otherSchoolId)), "other student cannot read history");
    Check(await BusinessFailureAsync(() => portal.GetStudentAwardDisciplinesAsync(otherUserId, new() { SchoolId = schoolId })), "unbound school rejected");
    Check(await BusinessFailureAsync(() => service.RevokeAsync(id, operatorId, new()
    {
        SchoolId = schoolId, CommandId = command.CommandId, ExpectedRevision = 2, Reason = "Reuse"
    })), "same command different operation rejected");
    Check(await BusinessFailureAsync(() => service.PublishAsync(id, otherUserId, command)), "same command different actor rejected");
    Check(await BusinessFailureAsync(() => service.RevokeAsync(id, operatorId, new()
    {
        SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 1, Reason = "Stale"
    })), "stale revoke rejected");
    stage = "revocation and immutable history";
    var revoke = await service.RevokeAsync(id, operatorId, new()
    {
        SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 2, Reason = "Corrective revocation"
    });
    Check(revoke.Status == "REVOKED" && revoke.Revision == 3, "revoke advances status and revision");
    var replayAfterRevoke = await service.PublishAsync(id, operatorId, command);
    Check(replayAfterRevoke.Replayed && replayAfterRevoke.Status == "PUBLISHED"
        && (await service.GetAsync(schoolId, id))?.Status == "REVOKED", "old replay returns original result without undoing revoke");
    Check((await portal.GetStudentAwardActionsAsync(userId, id, schoolId)).Count == 2, "student history exposes only publish and revoke");
    var history = await service.GetActionsAsync(schoolId, id, new PageRequest());
    Check(history.TotalCount == 4 && history.Items.Any(x => x.ActionType == "CREATE" && x.Snapshot.Contains("Test discipline")), "original snapshot retained after edit");
    Check(await BusinessFailureAsync(() => new SchoolPeopleAdminService(db, work).DeleteStudentAsync(studentId)), "student deletion cannot remove award history");
    var cancelledId = await service.CreateAsync(operatorId, Draft(schoolId, studentId));
    Check(await BusinessFailureAsync(() => service.CancelAsync(cancelledId, operatorId, new()
    {
        SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 0
    })), "cancel requires reason");
    await service.CancelAsync(cancelledId, operatorId, new()
    {
        SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 0, Reason = "Duplicate draft"
    });
    Check(await portal.GetStudentAwardDisciplineAsync(userId, cancelledId, schoolId) == null, "cancelled draft stays private");
    stage = "academic change owner scope";
    var changeId = IdGenerator.New();
    await db.Insertable(new SchoolAcademicChange
    {
        Id = changeId, SchoolId = schoolId, StudentId = studentId, ChangeType = "SUSPEND", OldStatus = "ACTIVE", NewStatus = "SUSPENDED",
        OldClassId = IdGenerator.New(), Reason = "Test academic change", CreatedBy = operatorId, CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
    Check((await portal.GetStudentAcademicChangesAsync(userId, new() { SchoolId = schoolId })).TotalCount == 1, "academic change visible to owner");
    Check(await portal.GetStudentAcademicChangeAsync(otherUserId, changeId, otherSchoolId) == null, "academic change hidden from other student");
    stage = "competing publication commands";
    var competingId = await service.CreateAsync(operatorId, Draft(schoolId, studentId));
    async Task<bool> CompetingPublishAsync()
    {
        using var concurrentDb = CreateDb(builder.ConnectionString);
        await using var concurrentWork = new UnitOfWork(concurrentDb, NullLogger<UnitOfWork>.Instance);
        try
        {
            await new SchoolAwardDisciplineAdminService(concurrentDb, concurrentWork).PublishAsync(competingId, operatorId, new()
            {
                SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 0
            });
            return true;
        }
        catch (UserFriendlyException) { return false; }
    }
    var competing = await Task.WhenAll(CompetingPublishAsync(), CompetingPublishAsync());
    Check(competing.Count(x => x) == 1 && (await service.GetActionsAsync(schoolId, competingId, new())).TotalCount == 2,
        "different competing commands produce one publication and one history event");
    stage = "permission seed";
    foreach (var table in new[] { "sys_function_action", "sys_role", "sys_role_permission", "sys_api_action" })
        await ExecuteSqlAsync(setup, $"create table {table} (like public.{table} including all)");
    await ExecuteSqlAsync(setup, "insert into sys_role select * from public.sys_role where code='SYSTEM_ADMIN'");
    await ExecuteSqlAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlDirectory, "seed/041_school_award_discipline_permissions.sql")));
    await using var permissionCount = new NpgsqlCommand("select count(*) from sys_function_action where code like 'school.student.award-discipline%'", setup);
    Check(Convert.ToInt32(await permissionCount.ExecuteScalarAsync()) == 3, "permission seed registers page and two high-risk actions");
    Console.WriteLine($"{checks} integration checks passed in isolated schema.");
    return 0;
}
catch (Exception error)
{
    var message = error.Message.Replace(connectionString, "[redacted]", StringComparison.Ordinal);
    if (!string.IsNullOrEmpty(builder.Password)) message = message.Replace(builder.Password, "[redacted]", StringComparison.Ordinal);
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}: {message}");
    return 1;
}
finally
{
    if (schemaCreated)
    {
        await ExecuteSqlAsync(adminConnection, $"drop schema {schema} cascade");
        Console.WriteLine("Isolated test schema removed.");
    }
}

static SqlSugarClient CreateDb(string connection) => new(new ConnectionConfig
{
    ConnectionString = connection, DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true
});

static SchoolStudent Student(Guid id, Guid schoolId, string number) => new()
{
    Id = id, SchoolId = schoolId, StudentNo = number, Name = number, Status = "ACTIVE", EnrollmentYear = 2026,
    DepartmentId = IdGenerator.New(), MajorId = IdGenerator.New(), GradeId = IdGenerator.New(), ClassId = IdGenerator.New(), CreatedAt = DateTime.UtcNow
};

static async Task ExecuteSqlAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}

static async Task<bool> BusinessFailureAsync(Func<Task> action)
{
    try { await action(); return false; }
    catch (UserFriendlyException) { return true; }
}
