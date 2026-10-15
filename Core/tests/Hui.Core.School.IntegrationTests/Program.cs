using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Paging;
using Hui.Core.School;
using Hui.Core.School.Admin;
using Hui.Core.School.Entities;
using Hui.Core.System.Entities;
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
    foreach (var script in new[] { "057_school_phase1.sql", "061_school_teaching.sql", "064_school_attendance_exam_grade.sql", "065_school_account_binding.sql", "072_school_academic_change.sql", "080_school_award_discipline.sql", "084_school_aid.sql" })
    {
        var sql = await File.ReadAllTextAsync(Path.Combine(sqlDirectory, script));
        var menuIndex = sql.IndexOf("with menu_data", StringComparison.OrdinalIgnoreCase);
        if (menuIndex >= 0) sql = sql[..menuIndex];
        await ExecuteSqlAsync(setup, sql);
    }
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo));
    var schoolId = IdGenerator.New();
    var otherSchoolId = IdGenerator.New();
    var studentId = IdGenerator.New();
    var otherStudentId = IdGenerator.New();
    var userId = IdGenerator.New();
    var otherUserId = IdGenerator.New();
    var operatorId = IdGenerator.New();
    await db.Insertable(new SUser { Id = operatorId, Account = "operator-fixture", LoginName = "fixture_op", State = 1, PasswordHash = "FIXTURE", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SUserInfo { UserId = operatorId, Name = "资助专员", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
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
    var pagedAwards = await service.GetListAsync(new() { SchoolId = schoolId });
    Check(pagedAwards.TotalCount == 1 && pagedAwards.Items.Single().CreatedName == "资助专员", "admin list and projection with created name");
    Check((await service.GetAsync(schoolId, id))?.CreatedName == "资助专员", "admin detail with created name");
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
    Check(history.Items.All(x => x.OperatorName == "资助专员"), "operator name resolved in award action history");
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
    stage = "aid migration and lifecycle";
    var termId = IdGenerator.New();
    await ExecuteSqlAsync(setup, $"insert into school_term(id,school_id,academic_year,semester,name,start_date,end_date,created_at) values('{termId}','{schoolId}','2026',1,'Test term','2026-09-01','2027-01-31',now())");
    var aid = new SchoolAidAdminService(db, work);
    SaveSchoolAidProgramInput AidDraft(string code, int quota = 1, decimal budget = 100) => new()
    {
        SchoolId = schoolId, TermId = termId, Code = code, Name = code, Description = "Test aid",
        Quota = quota, TotalBudget = budget, AmountPerPerson = 100,
        StartsAt = DateTimeOffset.UtcNow.AddHours(-1), EndsAt = DateTimeOffset.UtcNow.AddHours(1)
    };
    var programId = await aid.SaveProgramAsync(operatorId, AidDraft("A001"));
    Check(await portal.GetStudentAidProgramAsync(userId, programId, schoolId) == null, "aid draft hidden");
    Check(await BusinessFailureAsync(() => aid.SaveProgramAsync(operatorId, AidDraft("A001"))), "aid duplicate code rejected");
    Check(await BusinessFailureAsync(() => new SchoolAcademicAdminService(db, work).DeleteTermAsync(termId)), "aid protects term history");
    var publishAid = new SchoolAidCommandInput { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 0 };
    await aid.TransitionProgramAsync(programId, operatorId, publishAid, false);
    Check((await aid.TransitionProgramAsync(programId, operatorId, publishAid, false)).Replayed, "aid publish replay");
    var editAid = AidDraft("A001"); editAid.Id = programId; editAid.ExpectedRevision = 1;
    Check(await BusinessFailureAsync(() => aid.SaveProgramAsync(operatorId, editAid)), "published aid rules frozen");
    Check(await portal.GetStudentAidProgramAsync(otherUserId, programId, otherSchoolId) == null, "aid project school isolation");
    Check(await BusinessFailureAsync(() => portal.SubmitStudentAidAsync(otherUserId, new() { SchoolId = otherSchoolId, ProgramId = programId, Reason = "Need aid" })), "cross-school aid submit blocked");
    var applicationId = await portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = programId, Reason = "Need aid" });
    Check(await portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = programId, Reason = "Need aid" }) == applicationId, "same pending submission returns existing ID");
    Check(await BusinessFailureAsync(() => portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = programId, Reason = "Changed reason" })), "duplicate submission cannot replace reason");
    Check(await portal.GetStudentAidApplicationAsync(otherUserId, applicationId, otherSchoolId) == null, "aid application private");
    Check((await aid.GetApplicationsAsync(new() { SchoolId = schoolId, ProgramId = programId })).Items.Single().StudentNo == "S001", "aid admin joined projection");
    Check(await BusinessFailureAsync(() => aid.TransitionProgramAsync(programId, operatorId,
        new() { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 1, Reason = "Close" }, true)), "pending applications block close");
    var reviewAid = new ReviewSchoolAidInput { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 0, Decision = "APPROVE" };
    async Task<SchoolAidCommandResult> ConcurrentReviewAsync()
    {
        using var concurrentDb = CreateDb(builder.ConnectionString);
        await using var concurrentWork = new UnitOfWork(concurrentDb, NullLogger<UnitOfWork>.Instance);
        return await new SchoolAidAdminService(concurrentDb, concurrentWork).ReviewAsync(applicationId, operatorId, reviewAid);
    }
    var aidResults = await Task.WhenAll(ConcurrentReviewAsync(), ConcurrentReviewAsync());
    Check(aidResults.Count(x => x.Replayed) == 1 && aidResults.All(x => x.AwardedAmount == 100), "concurrent same approval reserves once");
    var approvedProgram = await aid.GetProgramAsync(schoolId, programId);
    Check(approvedProgram!.AwardedCount == 1 && approvedProgram.AwardedAmount == 100 && approvedProgram.Revision == 2, "approved aid capacity and revision");
    Check(await BusinessFailureAsync(() => aid.ReviewAsync(applicationId, otherUserId, reviewAid)), "approval command cannot change actor");
    var closeAid = new SchoolAidCommandInput { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 2, Reason = "Finished" };
    await aid.TransitionProgramAsync(programId, operatorId, closeAid, true);
    Check((await aid.ReviewAsync(applicationId, operatorId, reviewAid)).Replayed, "approval replay after close");
    Check((await aid.TransitionProgramAsync(programId, operatorId, closeAid, true)).Replayed, "close replay");
    Check((await portal.GetStudentAidActionsAsync(userId, applicationId, schoolId)).Single().AwardedAmount == 100, "student own aid audit");
    var programActions = await aid.GetProgramActionsAsync(schoolId, programId);
    Check(programActions.Count == 2 && programActions.All(x => x.OperatorName == "资助专员"), "aid program audit with operator name");
    var appActions = await aid.GetApplicationActionsAsync(schoolId, applicationId);
    Check(appActions.Count == 1 && appActions[0].OperatorName == "资助专员", "aid application audit with operator name");
    var cancelProgramId = await aid.SaveProgramAsync(operatorId, AidDraft("A002"));
    var editableAid = AidDraft("A002"); editableAid.Id = cancelProgramId; editableAid.Name = "Edited aid";
    await aid.SaveProgramAsync(operatorId, editableAid);
    Check((await aid.GetProgramAsync(schoolId, cancelProgramId)) is { Revision: 1, Name: "Edited aid" }, "aid draft edit preserves UTC and advances revision");
    var invalidMoney = AidDraft("INVALID"); invalidMoney.AmountPerPerson = 0.001m;
    Check(await BusinessFailureAsync(() => aid.SaveProgramAsync(operatorId, invalidMoney)), "aid rejects precision beyond two decimals");
    await aid.TransitionProgramAsync(cancelProgramId, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New(), ExpectedRevision = 1 }, false);
    var cancelApplicationId = await portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = cancelProgramId, Reason = "Cancel test" });
    var cancelAid = new CancelSchoolStudentAidInput { SchoolId = schoolId, CommandId = IdGenerator.New() };
    await portal.CancelStudentAidAsync(userId, cancelApplicationId, cancelAid);
    Check((await portal.CancelStudentAidAsync(userId, cancelApplicationId, cancelAid)).Replayed, "student aid cancellation replay");
    Check(await BusinessFailureAsync(() => portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = cancelProgramId, Reason = "Cancel test" })), "cancelled aid cannot resubmit");
    Check(await BusinessFailureAsync(() => aid.ReviewAsync(cancelApplicationId, operatorId,
        new() { SchoolId = schoolId, CommandId = IdGenerator.New(), Decision = "APPROVE" })), "cancelled aid cannot approve");
    Check((await aid.GetProgramAsync(schoolId, cancelProgramId))!.AwardedCount == 0, "failed review rolls capacity back");
    stage = "aid concurrent capacity";
    var thirdStudentId = IdGenerator.New(); var thirdUserId = IdGenerator.New();
    await db.Insertable(Student(thirdStudentId, schoolId, "S003")).ExecuteCommandAsync();
    await db.Insertable(new SchoolAccountBinding { Id = IdGenerator.New(), UserId = thirdUserId, SchoolId = schoolId, SubjectId = thirdStudentId, SubjectType = "STUDENT", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var capacityId = await aid.SaveProgramAsync(operatorId, AidDraft("A003", 2, 100));
    await aid.TransitionProgramAsync(capacityId, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New() }, false);
    var capacityOne = await portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = capacityId, Reason = "One" });
    var capacityTwo = await portal.SubmitStudentAidAsync(thirdUserId, new() { SchoolId = schoolId, ProgramId = capacityId, Reason = "Two" });
    async Task<bool> CapacityReviewAsync(Guid application)
    {
        using var concurrentDb = CreateDb(builder.ConnectionString);
        await using var concurrentWork = new UnitOfWork(concurrentDb, NullLogger<UnitOfWork>.Instance);
        try
        {
            await new SchoolAidAdminService(concurrentDb, concurrentWork).ReviewAsync(application, operatorId,
                new() { SchoolId = schoolId, CommandId = IdGenerator.New(), Decision = "APPROVE" });
            return true;
        }
        catch (UserFriendlyException) { return false; }
    }
    var capacityResults = await Task.WhenAll(CapacityReviewAsync(capacityOne), CapacityReviewAsync(capacityTwo));
    Check(capacityResults.Count(x => x) == 1 && (await aid.GetProgramAsync(schoolId, capacityId))!.AwardedAmount == 100, "concurrent approvals cannot exceed budget");
    var remaining = (await aid.GetApplicationsAsync(new() { SchoolId = schoolId, ProgramId = capacityId, Status = "PENDING" })).Items.Single();
    await aid.ReviewAsync(remaining.Id, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New(), Decision = "REJECT", Reason = "Budget exhausted" });
    Check((await portal.GetStudentAidActionsAsync(remaining.StudentId == studentId ? userId : thirdUserId, remaining.Id, schoolId)).Single().Reason == "Budget exhausted", "student sees rejection reason");
    var quotaId = await aid.SaveProgramAsync(operatorId, AidDraft("A004", 1, 200));
    await aid.TransitionProgramAsync(quotaId, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New() }, false);
    var quotaOne = await portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = quotaId, Reason = "One" });
    var quotaTwo = await portal.SubmitStudentAidAsync(thirdUserId, new() { SchoolId = schoolId, ProgramId = quotaId, Reason = "Two" });
    Check((await Task.WhenAll(CapacityReviewAsync(quotaOne), CapacityReviewAsync(quotaTwo))).Count(x => x) == 1
        && (await aid.GetProgramAsync(schoolId, quotaId))!.AwardedCount == 1, "concurrent approvals cannot exceed quota");
    var futureDraft = AidDraft("A005"); futureDraft.StartsAt = DateTimeOffset.UtcNow.AddHours(1); futureDraft.EndsAt = DateTimeOffset.UtcNow.AddHours(2);
    var futureId = await aid.SaveProgramAsync(operatorId, futureDraft);
    await aid.TransitionProgramAsync(futureId, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New() }, false);
    Check(await BusinessFailureAsync(() => portal.SubmitStudentAidAsync(userId, new() { SchoolId = schoolId, ProgramId = futureId, Reason = "Early" })), "aid application window enforced");
    await db.Updateable<SchoolStudent>().SetColumns(x => x.Status == "SUSPENDED").Where(x => x.Id == thirdStudentId).ExecuteCommandAsync();
    var inactiveId = await aid.SaveProgramAsync(operatorId, AidDraft("A006"));
    await aid.TransitionProgramAsync(inactiveId, operatorId, new() { SchoolId = schoolId, CommandId = IdGenerator.New() }, false);
    Check(await BusinessFailureAsync(() => portal.SubmitStudentAidAsync(thirdUserId, new() { SchoolId = schoolId, ProgramId = inactiveId, Reason = "Inactive" })), "inactive student cannot request aid");
    await ExecuteSqlAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlDirectory, "seed/044_school_aid_permissions.sql")));
    await using var aidPermissionCount = new NpgsqlCommand("select count(*) from sys_function_action where code like 'school.student.aid%'", setup);
    Check(Convert.ToInt32(await aidPermissionCount.ExecuteScalarAsync()) == 4, "aid page and high-risk permission seed");
    stage = "aid lightweight options";
    var options = await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Keyword = " A00 ", PageSize = 2 });
    var optionsNext = await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Keyword = "A00", PageIndex = 2, PageSize = 2 });
    Check(options.TotalCount == 6 && options.Items.Count == 2 && optionsNext.Items.Count == 2
        && !options.Items.Select(x => x.Id).Intersect(optionsNext.Items.Select(x => x.Id)).Any(), "aid options stable database pagination");
    Check((await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Keyword = "Edited aid" })).Items.Single().Id == cancelProgramId, "aid options name search");
    Check((await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Id = programId })).Items.Single().Code == "A001", "aid closed option ID hydration");
    Check((await aid.GetProgramOptionsAsync(new() { SchoolId = otherSchoolId, Id = programId })).TotalCount == 0, "aid options ID cannot bypass school filter");
    Check((await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Id = programId, Status = " open " })).TotalCount == 0, "aid options ID cannot bypass status filter");
    Check((await aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, TermId = IdGenerator.New() })).TotalCount == 0, "aid options term filter");
    Check(await BusinessFailureAsync(() => aid.GetProgramOptionsAsync(new())), "aid options require school");
    Check(await BusinessFailureAsync(() => aid.GetProgramOptionsAsync(new() { SchoolId = schoolId, Status = "UNKNOWN" })), "aid options reject unknown status");
    Check(JsonSerializer.Serialize(options.Items.Single(x => x.Id == programId)).Contains("Description") == false, "aid options omit program details");
    stage = "paged school display names";
    var oldClassId = IdGenerator.New();
    var newClassId = IdGenerator.New();
    var teachingClassId = IdGenerator.New();
    var projectionChangeId = IdGenerator.New();
    await db.Insertable(new[] {
        new SchoolClass { Id = oldClassId, SchoolId = schoolId, Code = "C1", Name = "Old class", Enabled = false, CreatedAt = DateTime.UtcNow },
        new SchoolClass { Id = newClassId, SchoolId = schoolId, Code = "C2", Name = "New class", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await db.Insertable(new SchoolTeachingClass { Id = teachingClassId, SchoolId = schoolId, TermId = termId,
        Code = "TC1", Name = "Teaching class", Status = "CLOSED", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    await db.Insertable(new SchoolAcademicChange { Id = projectionChangeId, SchoolId = schoolId, StudentId = studentId,
        ChangeType = "TRANSFER", OldStatus = "ACTIVE", NewStatus = "ACTIVE", OldClassId = oldClassId,
        NewClassId = newClassId, Reason = "Test", Status = "APPROVED", CreatedBy = operatorId, CreatedAt = DateTime.UtcNow,
        ReviewedBy = operatorId, ReviewedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    stage = "leave display fixture";
    await ExecuteSqlAsync(setup, $"insert into school_leave_request(id,school_id,student_id,leave_type,start_date,end_date,reason,status,applied_at,created_at) values('{IdGenerator.New()}','{schoolId}','{studentId}','SICK','2026-10-05','2026-10-05','Test','APPROVED',now(),now())");
    stage = "grade display fixture";
    await db.Insertable(new SchoolCourseGrade { Id = IdGenerator.New(), SchoolId = schoolId, TermId = termId,
        TeachingClassId = teachingClassId, StudentId = studentId, Status = "PUBLISHED", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    stage = "display name queries";
    var operations = new SchoolTeachingOperationAdminService(db, work);
    var changes = new SchoolAcademicChangeAdminService(db, work);
    var leaveRow = (await operations.GetLeavesAsync(new() { SchoolId = schoolId })).Items.Single();
    Check(leaveRow.StudentNo == "S001" && leaveRow.StudentName != null, "leave page includes student labels");
    var gradeRow = (await operations.GetGradesAsync(new() { SchoolId = schoolId })).Items.Single();
    Check(gradeRow.StudentNo == "S001" && gradeRow.TeachingClassName == "Teaching class", "grade page includes student and closed class labels");
    var changeRow = (await changes.GetListAsync(new() { SchoolId = schoolId })).Items.Single(x => x.Id == projectionChangeId);
    Check(changeRow.StudentNo == "S001" && changeRow.OldClassName == "Old class" && changeRow.NewClassName == "New class"
        && changeRow.CreatedName == "资助专员" && changeRow.ReviewedName == "资助专员", "academic change includes disabled and current class labels and creator/reviewer names");
    var changeDetail = await changes.GetAsync(schoolId, projectionChangeId);
    Check(changeDetail!.OldClassName == "Old class" && changeDetail.CreatedName == "资助专员" && changeDetail.ReviewedName == "资助专员", "academic change detail uses same display labels and resolved names");
    await db.Deleteable<SchoolStudent>().Where(x => x.Id == studentId).ExecuteCommandAsync();
    await db.Deleteable<SchoolTeachingClass>().Where(x => x.Id == teachingClassId).ExecuteCommandAsync();
    Check((await operations.GetLeavesAsync(new() { SchoolId = schoolId })).TotalCount == 1
        && (await operations.GetLeavesAsync(new() { SchoolId = schoolId })).Items.Single().StudentName == null, "missing student does not hide leave history");
    Check((await operations.GetGradesAsync(new() { SchoolId = schoolId })).TotalCount == 1
        && (await operations.GetGradesAsync(new() { SchoolId = schoolId })).Items.Single().TeachingClassName == null, "missing reference does not hide grade history");
    stage = "attendance recording teacher scope";
    var recordingTeacherId = IdGenerator.New();
    var otherRecordingTeacherId = IdGenerator.New();
    var attendanceSessionId = IdGenerator.New();
    await db.Insertable(new[] {
        new SchoolTeacher { Id = recordingTeacherId, SchoolId = schoolId, EmployeeNo = "T001", Name = "登记教师", CreatedAt = DateTime.UtcNow },
        new SchoolTeacher { Id = otherRecordingTeacherId, SchoolId = otherSchoolId, EmployeeNo = "T001", Name = "其他学校教师", CreatedAt = DateTime.UtcNow }
    }).ExecuteCommandAsync();
    await ExecuteSqlAsync(setup, $"insert into school_class_session(id,school_id,term_id,teaching_class_id,session_date,teacher_id,classroom_id,start_section,end_section,status,created_at) values('{attendanceSessionId}','{schoolId}','{termId}','{teachingClassId}','2026-10-05','{recordingTeacherId}','{IdGenerator.New()}',1,2,'SCHEDULED',now())");
    await db.Insertable(new SchoolTeachingClassStudent { Id = IdGenerator.New(), TeachingClassId = teachingClassId,
        StudentId = studentId, Status = "ACTIVE", EnrolledAt = DateTime.UtcNow }).ExecuteCommandAsync();
    Task SaveAttendanceAsync(Guid? teacherId) => operations.SaveAttendanceAsync(new() {
        SessionId = attendanceSessionId, StudentId = studentId, Status = "NORMAL", RecordedByTeacherId = teacherId });
    Check(await BusinessFailureAsync(() => SaveAttendanceAsync(IdGenerator.New())), "attendance rejects unknown recording teacher");
    Check(await BusinessFailureAsync(() => SaveAttendanceAsync(otherRecordingTeacherId)), "attendance rejects cross-school recording teacher");
    Check(await BusinessFailureAsync(() => SaveAttendanceAsync(Guid.Empty)), "attendance rejects empty recording teacher id");
    Check(!await db.Queryable<SchoolAttendanceRecord>().AnyAsync(x => x.SessionId == attendanceSessionId), "invalid teacher cannot write attendance");
    await SaveAttendanceAsync(recordingTeacherId);
    Check((await db.Queryable<SchoolAttendanceRecord>().SingleAsync(x => x.SessionId == attendanceSessionId)).RecordedByTeacherId == recordingTeacherId,
        "attendance accepts same-school recording teacher");
    Check(await BusinessFailureAsync(() => SaveAttendanceAsync(otherRecordingTeacherId)) &&
        (await db.Queryable<SchoolAttendanceRecord>().SingleAsync(x => x.SessionId == attendanceSessionId)).RecordedByTeacherId == recordingTeacherId,
        "invalid update preserves existing attendance");
    await SaveAttendanceAsync(null);
    Check((await db.Queryable<SchoolAttendanceRecord>().SingleAsync(x => x.SessionId == attendanceSessionId)).RecordedByTeacherId == null,
        "optional recording teacher remains supported");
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
