using Hui.Core;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolAidAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SchoolOptionDto>> GetProgramOptionsAsync(SchoolAidProgramOptionsQuery input)
    {
        RequireSchool(input.SchoolId);
        var keyword = input.Keyword?.Trim();
        var status = Filter(input.Status, ["DRAFT", "OPEN", "CLOSED"]);
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolAidProgram>()
            .Where(x => x.SchoolId == input.SchoolId)
            .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId)
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id)
            .WhereIF(status != null, x => x.Status == status)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .OrderBy(x => x.Id)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolAidProgramDto>> GetProgramsAsync(SchoolAidProgramQuery input)
    {
        RequireSchool(input.SchoolId);
        var status = Filter(input.Status, ["DRAFT", "OPEN", "CLOSED"]);
        RefAsync<int> total = 0;
        var items = await ProgramQuery(input.SchoolId).WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId)
            .WhereIF(status != null, x => x.Status == status).OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<SchoolAidProgramDto?> GetProgramAsync(Guid schoolId, Guid id)
    {
        RequireSchool(schoolId);
        return ProgramQuery(schoolId).Where(x => x.Id == id).FirstAsync()!;
    }

    public async Task<Guid> SaveProgramAsync(Guid userId, SaveSchoolAidProgramInput input)
    {
        RequireSchool(input.SchoolId);
        if (input.TermId == Guid.Empty || input.Id == Guid.Empty || input.ExpectedRevision < 0 || input.Quota < 1
            || string.IsNullOrWhiteSpace(input.Code) || input.Code.Trim().Length > 50
            || string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 150
            || string.IsNullOrWhiteSpace(input.Description) || input.Description.Trim().Length > 2000
            || input.StartsAt >= input.EndsAt || !Money(input.AmountPerPerson) || !Money(input.TotalBudget)
            || input.TotalBudget < input.AmountPerPerson)
            throw new UserFriendlyException("项目、时间窗口、名额或金额不合法，金额最多两位小数。");
        await unitOfWork.BeginAsync();
        try
        {
            // 学校行串行化同学期编号的创建与改名，避免先检查后插入的竞态。
            if (await db.Updateable<SchoolInfo>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
                .Where(x => x.Id == input.SchoolId && x.Enabled).ExecuteCommandAsync() != 1)
                throw new UserFriendlyException("学校不存在或已停用。");
            if (!await db.Queryable<SchoolTerm>().AnyAsync(x => x.Id == input.TermId && x.SchoolId == input.SchoolId && x.Enabled))
                throw new UserFriendlyException("学期不存在、已停用或不属于当前学校。");
            var code = input.Code.Trim();
            if (await db.Queryable<SchoolAidProgram>().Where(x => x.SchoolId == input.SchoolId && x.TermId == input.TermId && x.Code == code)
                .WhereIF(input.Id.HasValue, x => x.Id != input.Id.GetValueOrDefault()).AnyAsync())
                throw new UserFriendlyException("当前学期已存在该项目编号。");
            var now = DateTime.UtcNow;
            var startsAt = input.StartsAt.UtcDateTime;
            var endsAt = input.EndsAt.UtcDateTime;
            var id = input.Id ?? IdGenerator.New();
            if (input.Id.HasValue)
            {
                var changed = await db.Updateable(new SchoolAidProgram
                {
                    TermId = input.TermId, Code = code, Name = input.Name.Trim(), Description = input.Description.Trim(),
                    Quota = input.Quota, TotalBudget = input.TotalBudget, AmountPerPerson = input.AmountPerPerson,
                    Id = id, StartsAt = startsAt, EndsAt = endsAt, Revision = input.ExpectedRevision + 1, UpdatedAt = now
                }).UpdateColumns(x => new { x.TermId, x.Code, x.Name, x.Description, x.Quota, x.TotalBudget,
                    x.AmountPerPerson, x.StartsAt, x.EndsAt, x.Revision, x.UpdatedAt })
                    .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("项目不存在、已发布或版本冲突。");
            }
            else
            {
                await db.Insertable(new SchoolAidProgram
                {
                    Id = id, SchoolId = input.SchoolId, TermId = input.TermId, Code = code, Name = input.Name.Trim(),
                    Description = input.Description.Trim(), Quota = input.Quota, TotalBudget = input.TotalBudget,
                    AmountPerPerson = input.AmountPerPerson, StartsAt = startsAt,
                    EndsAt = endsAt, CreatedBy = userId, CreatedAt = now
                }).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<SchoolAidCommandResult> TransitionProgramAsync(Guid id, Guid userId, SchoolAidCommandInput input, bool close)
    {
        RequireSchool(input.SchoolId);
        var reason = CommandReason(input.CommandId, input.ExpectedRevision, input.Reason, close);
        var action = close ? "CLOSE" : "PUBLISH";
        await unitOfWork.BeginAsync();
        try
        {
            await LockProgramAsync(input.SchoolId, id);
            var prior = await db.Queryable<SchoolAidProgramAction>().Where(x => x.ProgramId == id && x.SchoolId == input.SchoolId && x.CommandId == input.CommandId).FirstAsync();
            if (prior != null)
            {
                if (prior.OperatorId != userId || prior.ActionType != action || prior.ExpectedRevision != input.ExpectedRevision || prior.Reason != reason)
                    throw new UserFriendlyException("命令ID已经用于不同操作。");
                await unitOfWork.CommitAsync();
                return new(id, prior.Revision, prior.Status, 0, true);
            }
            var program = await db.Queryable<SchoolAidProgram>().InSingleAsync(id);
            if (program.Revision != input.ExpectedRevision || program.Status != (close ? "OPEN" : "DRAFT"))
                throw new UserFriendlyException("项目状态不允许或版本冲突。");
            if (!close && (program.EndsAt <= DateTime.UtcNow || !await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == input.SchoolId && x.Enabled)))
                throw new UserFriendlyException("项目已过申请截止时间或学校已停用。");
            if (close && await db.Queryable<SchoolAidApplication>().AnyAsync(x => x.ProgramId == id && x.Status == "PENDING"))
                throw new UserFriendlyException("请先处理完全部待审申请再关闭项目。");
            var status = close ? "CLOSED" : "OPEN";
            await db.Updateable<SchoolAidProgram>().SetColumns(x => new SchoolAidProgram { Status = status, Revision = x.Revision + 1 })
                .Where(x => x.Id == id && x.SchoolId == input.SchoolId).ExecuteCommandAsync();
            await db.Insertable(new SchoolAidProgramAction
            {
                Id = IdGenerator.New(), SchoolId = input.SchoolId, ProgramId = id, CommandId = input.CommandId,
                ActionType = action, ExpectedRevision = input.ExpectedRevision, Revision = program.Revision + 1,
                Status = status, Reason = reason, OperatorId = userId, CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return new(id, program.Revision + 1, status, 0, false);
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<PageResult<SchoolAidApplicationDto>> GetApplicationsAsync(SchoolAidApplicationQuery input)
    {
        RequireSchool(input.SchoolId);
        var status = Filter(input.Status, ["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
        RefAsync<int> total = 0;
        var items = await ApplicationQuery(input.SchoolId).WhereIF(input.ProgramId.HasValue, x => x.ProgramId == input.ProgramId)
            .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId).WhereIF(status != null, x => x.Status == status)
            .OrderBy(x => x.Id, OrderByType.Desc).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public Task<SchoolAidApplicationDto?> GetApplicationAsync(Guid schoolId, Guid id)
    {
        RequireSchool(schoolId);
        return ApplicationQuery(schoolId).Where(x => x.Id == id).FirstAsync()!;
    }

    public async Task<SchoolAidCommandResult> ReviewAsync(Guid id, Guid userId, ReviewSchoolAidInput input)
    {
        RequireSchool(input.SchoolId);
        var action = Filter(input.Decision, ["APPROVE", "REJECT"]) ?? throw new UserFriendlyException("请选择审核结果。");
        var reason = CommandReason(input.CommandId, input.ExpectedRevision, input.Reason, action == "REJECT");
        await unitOfWork.BeginAsync();
        try
        {
            var application = await db.Queryable<SchoolAidApplication>().Where(x => x.Id == id && x.SchoolId == input.SchoolId).FirstAsync()
                ?? throw new UserFriendlyException("申请不存在。");
            await LockProgramAsync(input.SchoolId, application.ProgramId);
            var prior = await db.Queryable<SchoolAidApplicationAction>().Where(x => x.ApplicationId == id && x.SchoolId == input.SchoolId && x.CommandId == input.CommandId).FirstAsync();
            if (prior != null)
            {
                if (prior.OperatorId != userId || prior.ActionType != action || prior.ExpectedRevision != input.ExpectedRevision || prior.Reason != reason)
                    throw new UserFriendlyException("命令ID已经用于不同操作。");
                await unitOfWork.CommitAsync();
                return new(id, prior.Revision, prior.Status, prior.AwardedAmount, true);
            }
            var program = await db.Queryable<SchoolAidProgram>().InSingleAsync(application.ProgramId);
            if (program.Status != "OPEN") throw new UserFriendlyException("当前项目不能审核。");
            decimal amount = 0;
            if (action == "APPROVE")
            {
                if (await db.Updateable<SchoolStudent>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
                    .Where(x => x.Id == application.StudentId && x.SchoolId == input.SchoolId && x.Enabled && x.Status == "ACTIVE").ExecuteCommandAsync() != 1
                    || !await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == input.SchoolId && x.Enabled))
                    throw new UserFriendlyException("学生不在读、已停用或学校已停用。");
                amount = program.AmountPerPerson;
                var reserved = await db.Updateable<SchoolAidProgram>().SetColumns(x => new SchoolAidProgram
                { AwardedCount = x.AwardedCount + 1, AwardedAmount = x.AwardedAmount + amount, Revision = x.Revision + 1 })
                    .Where(x => x.Id == program.Id && x.Status == "OPEN" && x.AwardedCount < x.Quota && x.AwardedAmount + amount <= x.TotalBudget)
                    .ExecuteCommandAsync();
                if (reserved != 1) throw new UserFriendlyException("资助名额或预算不足。");
            }
            var status = action == "APPROVE" ? "APPROVED" : "REJECTED";
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<SchoolAidApplication>().SetColumns(x => new SchoolAidApplication
                { Status = status, AwardedAmount = amount, Revision = x.Revision + 1, ReviewedAt = now })
                .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "PENDING" && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("申请已处理或版本冲突，请刷新后重试。");
            await db.Insertable(new SchoolAidApplicationAction
            {
                Id = IdGenerator.New(), SchoolId = input.SchoolId, ApplicationId = id, CommandId = input.CommandId,
                ActionType = action, ExpectedRevision = input.ExpectedRevision, Revision = input.ExpectedRevision + 1,
                Status = status, AwardedAmount = amount, Reason = reason, OperatorId = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return new(id, input.ExpectedRevision + 1, status, amount, false);
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<List<SchoolAidActionDto>> GetApplicationActionsAsync(Guid schoolId, Guid id)
    {
        RequireSchool(schoolId);
        if (!await db.Queryable<SchoolAidApplication>().AnyAsync(x => x.Id == id && x.SchoolId == schoolId)) throw new UserFriendlyException("申请不存在。");
        var items = await db.Queryable<SchoolAidApplicationAction>().Where(x => x.ApplicationId == id && x.SchoolId == schoolId)
            .OrderBy(x => x.Revision).Select(x => new SchoolAidActionDto
            {
                ActionType = x.ActionType, CommandId = x.CommandId, ExpectedRevision = x.ExpectedRevision, Revision = x.Revision,
                Status = x.Status, AwardedAmount = x.AwardedAmount, Reason = x.Reason, OperatorId = x.OperatorId, CreatedAt = x.CreatedAt
            }).ToListAsync();
        await PopulateOperatorNamesAsync(items);
        return items;
    }

    public async Task<List<SchoolAidActionDto>> GetProgramActionsAsync(Guid schoolId, Guid id)
    {
        RequireSchool(schoolId);
        if (!await db.Queryable<SchoolAidProgram>().AnyAsync(x => x.Id == id && x.SchoolId == schoolId)) throw new UserFriendlyException("项目不存在。");
        var items = await db.Queryable<SchoolAidProgramAction>().Where(x => x.ProgramId == id && x.SchoolId == schoolId)
            .OrderBy(x => x.Revision).Select(x => new SchoolAidActionDto
            {
                ActionType = x.ActionType, CommandId = x.CommandId, ExpectedRevision = x.ExpectedRevision, Revision = x.Revision,
                Status = x.Status, Reason = x.Reason, OperatorId = x.OperatorId, CreatedAt = x.CreatedAt
            }).ToListAsync();
        await PopulateOperatorNamesAsync(items);
        return items;
    }

    private async Task PopulateOperatorNamesAsync(List<SchoolAidActionDto> actions)
    {
        var operatorIds = actions.Select(x => x.OperatorId).Where(x => x != Guid.Empty).Distinct().ToArray();
        if (operatorIds.Length == 0) return;
        var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((u, info) => u.Id == info.UserId)
            .Where((u, info) => operatorIds.Contains(u.Id))
            .Select((u, info) => new { u.Id, info.Name, info.Nickname, u.LoginName, u.Account }).ToListAsync();
        var map = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var action in actions)
        {
            action.OperatorName = map.GetValueOrDefault(action.OperatorId);
        }
    }

    private async Task LockProgramAsync(Guid schoolId, Guid id)
    {
        // 项目作为提交、取消与审核的共同锁，预算与申请状态在同一事务中提交。
        if (await db.Updateable<SchoolAidProgram>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
            .Where(x => x.Id == id && x.SchoolId == schoolId).ExecuteCommandAsync() != 1) throw new UserFriendlyException("项目不存在。");
    }

    private ISugarQueryable<SchoolAidProgramDto> ProgramQuery(Guid schoolId) => db.Queryable<SchoolAidProgram, SchoolTerm>(
        (program, term) => new JoinQueryInfos(JoinType.Inner, program.TermId == term.Id && program.SchoolId == term.SchoolId))
        .Where((program, term) => program.SchoolId == schoolId)
        .Select((program, term) => new SchoolAidProgramDto
        {
            Id = program.Id, SchoolId = program.SchoolId, TermId = program.TermId, TermName = term.Name,
            Code = program.Code, Name = program.Name, Description = program.Description,
            Quota = program.Quota, AwardedCount = program.AwardedCount, TotalBudget = program.TotalBudget, AwardedAmount = program.AwardedAmount,
            AmountPerPerson = program.AmountPerPerson, StartsAt = program.StartsAt, EndsAt = program.EndsAt,
            Status = program.Status, Revision = program.Revision
        }).MergeTable();

    private ISugarQueryable<SchoolAidApplicationDto> ApplicationQuery(Guid schoolId) => db.Queryable<SchoolAidApplication, SchoolStudent, SchoolAidProgram>(
        (application, student, program) => new JoinQueryInfos(JoinType.Inner, application.StudentId == student.Id && application.SchoolId == student.SchoolId,
            JoinType.Inner, application.ProgramId == program.Id && application.SchoolId == program.SchoolId))
        .Where((application, student, program) => application.SchoolId == schoolId)
        .Select((application, student, program) => new SchoolAidApplicationDto
        {
            Id = application.Id, SchoolId = application.SchoolId, ProgramId = application.ProgramId, StudentId = application.StudentId,
            StudentNo = student.StudentNo, StudentName = student.Name, ProgramName = program.Name, Reason = application.Reason,
            Status = application.Status, Revision = application.Revision, AwardedAmount = application.AwardedAmount,
            CreatedAt = application.CreatedAt, ReviewedAt = application.ReviewedAt
        }).MergeTable();

    private static void RequireSchool(Guid id) { if (id == Guid.Empty) throw new UserFriendlyException("请选择学校。"); }
    private static bool Money(decimal value) => value > 0 && value <= 999999999999999999.99m && decimal.Round(value, 2) == value;
    private static string? Filter(string? value, string[] allowed)
    {
        var result = string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();
        if (result != null && !allowed.Contains(result)) throw new UserFriendlyException("状态或操作不合法。");
        return result;
    }
    private static string? CommandReason(Guid commandId, int revision, string? value, bool required)
    {
        var reason = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        if (commandId == Guid.Empty || revision < 0 || reason?.Length > 1000 || (required && reason == null))
            throw new UserFriendlyException("命令ID、版本或原因不合法。");
        return reason;
    }
}
