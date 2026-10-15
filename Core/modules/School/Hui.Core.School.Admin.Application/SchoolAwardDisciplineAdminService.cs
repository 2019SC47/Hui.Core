using System.Text.Json;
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

public sealed class SchoolAwardDisciplineAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SchoolAwardDisciplineDto>> GetListAsync(SchoolAwardDisciplineQuery input)
    {
        RequireSchool(input.SchoolId);
        var status = NormalizeFilter(input.Status, ["DRAFT", "PUBLISHED", "REVOKED", "CANCELLED"]);
        var type = NormalizeFilter(input.RecordType, ["AWARD", "DISCIPLINE"]);
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await Query(input.SchoolId)
            .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId)
            .WhereIF(status != null, x => x.Status == status)
            .WhereIF(type != null, x => x.RecordType == type)
            .WhereIF(!string.IsNullOrEmpty(keyword), x => x.Title.Contains(keyword!) || x.Code.Contains(keyword!))
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await PopulateCreatedNamesAsync(items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolAwardDisciplineDto?> GetAsync(Guid schoolId, Guid id)
    {
        RequireSchool(schoolId);
        var item = await Query(schoolId).Where(x => x.Id == id).FirstAsync();
        if (item != null) await PopulateCreatedNamesAsync([item]);
        return item;
    }

    public async Task<Guid> CreateAsync(Guid userId, CreateSchoolAwardDisciplineInput input)
    {
        ValidateDraft(input);
        var type = NormalizeFilter(input.RecordType, ["AWARD", "DISCIPLINE"]);
        if (type == null) throw new UserFriendlyException("请选择奖励或处分类型。");
        await unitOfWork.BeginAsync();
        try
        {
            // 同学生的档案调整与奖惩录入串行，避免读取到跨校或停用前的旧身份。
            var studentChanged = await db.Updateable<SchoolStudent>()
                .SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
                .Where(x => x.Id == input.StudentId && x.SchoolId == input.SchoolId && x.Enabled).ExecuteCommandAsync();
            if (studentChanged != 1 || !await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == input.SchoolId && x.Enabled))
                throw new UserFriendlyException("学校或学生不存在、已停用，或学生不属于当前学校。");
            var record = new SchoolAwardDiscipline
            {
                Id = IdGenerator.New(), SchoolId = input.SchoolId, StudentId = input.StudentId,
                RecordType = type, Code = input.Code.Trim(), Title = input.Title.Trim(), Reason = input.Reason.Trim(),
                EffectiveDate = input.EffectiveDate, CreatedBy = userId, CreatedAt = DateTime.UtcNow
            };
            await db.Insertable(record).ExecuteCommandAsync();
            await db.Insertable(Action(record, "CREATE", userId, null, -1, null)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return record.Id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task UpdateAsync(Guid id, Guid userId, UpdateSchoolAwardDisciplineInput input)
    {
        ValidateDraft(input);
        await unitOfWork.BeginAsync();
        try
        {
            var changed = await db.Updateable<SchoolAwardDiscipline>()
                .SetColumns(x => new SchoolAwardDiscipline
                {
                    Code = input.Code.Trim(), Title = input.Title.Trim(), Reason = input.Reason.Trim(),
                    EffectiveDate = input.EffectiveDate, Revision = x.Revision + 1,
                    UpdatedBy = userId, UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "DRAFT" && x.Revision == input.ExpectedRevision)
                .ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("记录不存在、已发布或版本冲突，请刷新后重试。");
            var record = await db.Queryable<SchoolAwardDiscipline>().Where(x => x.Id == id && x.SchoolId == input.SchoolId).FirstAsync();
            await db.Insertable(Action(record, "EDIT", userId, null, input.ExpectedRevision, null)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public Task<SchoolAwardDisciplineCommandResult> PublishAsync(Guid id, Guid userId, SchoolAwardDisciplineCommandInput input) =>
        TransitionAsync(id, userId, input, "PUBLISH", "DRAFT", "PUBLISHED");

    public Task<SchoolAwardDisciplineCommandResult> RevokeAsync(Guid id, Guid userId, SchoolAwardDisciplineCommandInput input) =>
        TransitionAsync(id, userId, input, "REVOKE", "PUBLISHED", "REVOKED");

    public Task<SchoolAwardDisciplineCommandResult> CancelAsync(Guid id, Guid userId, SchoolAwardDisciplineCommandInput input) =>
        TransitionAsync(id, userId, input, "CANCEL", "DRAFT", "CANCELLED");

    public async Task<PageResult<SchoolAwardDisciplineActionDto>> GetActionsAsync(Guid schoolId, Guid id, PageRequest input)
    {
        RequireSchool(schoolId);
        if (!await db.Queryable<SchoolAwardDiscipline>().AnyAsync(x => x.Id == id && x.SchoolId == schoolId))
            throw new UserFriendlyException("奖惩记录不存在。");
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolAwardDisciplineAction>().Where(x => x.SchoolId == schoolId && x.RecordId == id)
            .OrderBy(x => x.Revision, OrderByType.Desc)
            .Select(x => new SchoolAwardDisciplineActionDto
            {
                Id = x.Id, ActionType = x.ActionType, CommandId = x.CommandId, ExpectedRevision = x.ExpectedRevision,
                Revision = x.Revision, Status = x.Status, Reason = x.Reason, Snapshot = x.Snapshot,
                OperatorId = x.OperatorId, CreatedAt = x.CreatedAt
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        var operatorIds = items.Select(x => x.OperatorId).Where(x => x != Guid.Empty).Distinct().ToArray();
        if (operatorIds.Length > 0)
        {
            var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((u, info) => u.Id == info.UserId)
                .Where((u, info) => operatorIds.Contains(u.Id))
                .Select((u, info) => new { u.Id, info.Name, info.Nickname, u.LoginName, u.Account }).ToListAsync();
            var map = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
            foreach (var item in items)
            {
                item.OperatorName = map.GetValueOrDefault(item.OperatorId);
            }
        }
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task<SchoolAwardDisciplineCommandResult> TransitionAsync(Guid id, Guid userId,
        SchoolAwardDisciplineCommandInput input, string actionType, string fromStatus, string toStatus)
    {
        RequireSchool(input.SchoolId);
        var reason = string.IsNullOrWhiteSpace(input.Reason) ? null : input.Reason.Trim();
        if (input.CommandId == Guid.Empty || input.ExpectedRevision < 0 || reason?.Length > 1000)
            throw new UserFriendlyException("命令ID、版本或处置原因不合法。");
        if (actionType != "PUBLISH" && reason == null) throw new UserFriendlyException("撤销或取消必须填写原因。");
        await unitOfWork.BeginAsync();
        try
        {
            var prior = await FindCommandAsync(input.SchoolId, id, input.CommandId);
            if (prior != null)
            {
                var replay = Replay(prior, userId, actionType, input.ExpectedRevision, reason);
                await unitOfWork.CommitAsync();
                return replay;
            }
            var now = DateTime.UtcNow;
            var update = db.Updateable<SchoolAwardDiscipline>()
                .SetColumns(x => new SchoolAwardDiscipline { Status = toStatus, Revision = x.Revision + 1, UpdatedBy = userId, UpdatedAt = now });
            if (actionType == "PUBLISH") update = update.SetColumns(x => x.PublishedAt == now);
            if (actionType == "REVOKE") update = update.SetColumns(x => x.RevokedAt == now);
            var changed = await update.Where(x => x.Id == id && x.SchoolId == input.SchoolId
                && x.Status == fromStatus && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            if (changed != 1)
            {
                // 并发同命令可能在条件更新等待期间提交，再读取历史判定重放。
                prior = await FindCommandAsync(input.SchoolId, id, input.CommandId);
                if (prior == null) throw new UserFriendlyException("记录不存在、状态不允许或版本冲突，请刷新后重试。");
                var replay = Replay(prior, userId, actionType, input.ExpectedRevision, reason);
                await unitOfWork.CommitAsync();
                return replay;
            }
            var record = await db.Queryable<SchoolAwardDiscipline>().Where(x => x.Id == id && x.SchoolId == input.SchoolId).FirstAsync();
            await db.Insertable(Action(record, actionType, userId, input.CommandId, input.ExpectedRevision, reason)).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return new(id, record.Revision, record.Status, false);
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    private Task<SchoolAwardDisciplineAction?> FindCommandAsync(Guid schoolId, Guid id, Guid commandId) =>
        db.Queryable<SchoolAwardDisciplineAction>().Where(x => x.SchoolId == schoolId && x.RecordId == id && x.CommandId == commandId).FirstAsync()!;

    private static SchoolAwardDisciplineCommandResult Replay(SchoolAwardDisciplineAction prior, Guid userId,
        string actionType, int expectedRevision, string? reason)
    {
        if (prior.OperatorId != userId || prior.ActionType != actionType || prior.ExpectedRevision != expectedRevision || prior.Reason != reason)
            throw new UserFriendlyException("命令ID已用于其他操作或不同参数。");
        return new(prior.RecordId, prior.Revision, prior.Status, true);
    }

    private static SchoolAwardDisciplineAction Action(SchoolAwardDiscipline record, string type, Guid userId,
        Guid? commandId, int expectedRevision, string? reason) => new()
    {
        Id = IdGenerator.New(), SchoolId = record.SchoolId, RecordId = record.Id, ActionType = type,
        CommandId = commandId, ExpectedRevision = expectedRevision, Revision = record.Revision,
        Status = record.Status, Reason = reason, OperatorId = userId, CreatedAt = DateTime.UtcNow,
        Snapshot = JsonSerializer.Serialize(new { record.StudentId, record.RecordType, record.Code, record.Title, record.Reason, record.EffectiveDate })
    };

    private ISugarQueryable<SchoolAwardDisciplineDto> Query(Guid schoolId) => db.Queryable<SchoolAwardDiscipline>()
        .InnerJoin<SchoolStudent>((record, student) => record.StudentId == student.Id && record.SchoolId == student.SchoolId)
        .Where((record, student) => record.SchoolId == schoolId)
        .Select((record, student) => new SchoolAwardDisciplineDto
        {
            Id = record.Id, SchoolId = record.SchoolId, StudentId = record.StudentId,
            StudentNo = student.StudentNo, StudentName = student.Name, RecordType = record.RecordType,
            Code = record.Code, Title = record.Title, Reason = record.Reason, EffectiveDate = record.EffectiveDate,
            Status = record.Status, Revision = record.Revision, CreatedBy = record.CreatedBy, CreatedAt = record.CreatedAt,
            PublishedAt = record.PublishedAt, RevokedAt = record.RevokedAt
        }).MergeTable();

    private static void ValidateDraft(SchoolAwardDisciplineDraftInput input)
    {
        RequireSchool(input.SchoolId);
        if (string.IsNullOrWhiteSpace(input.Code) || input.Code.Trim().Length > 50
            || string.IsNullOrWhiteSpace(input.Title) || input.Title.Trim().Length > 200
            || string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Trim().Length > 1000 || input.EffectiveDate == default)
            throw new UserFriendlyException("编号、标题、原因和生效日期必须合法。");
    }

    private static void RequireSchool(Guid schoolId)
    {
        if (schoolId == Guid.Empty) throw new UserFriendlyException("学校ID不能为空。");
    }

    private static string? NormalizeFilter(string? value, string[] allowed)
    {
        var normalized = string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();
        if (normalized != null && !allowed.Contains(normalized)) throw new UserFriendlyException("类型或状态筛选值不合法。");
        return normalized;
    }

    private async Task PopulateCreatedNamesAsync(IReadOnlyList<SchoolAwardDisciplineDto> items)
    {
        if (items.Count == 0) return;
        var userIds = items.Select(x => x.CreatedBy).Where(x => x != Guid.Empty).Distinct().ToArray();
        if (userIds.Length == 0) return;
        var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((u, info) => u.Id == info.UserId)
            .Where((u, info) => userIds.Contains(u.Id))
            .Select((u, info) => new { u.Id, info.Name, info.Nickname, u.LoginName, u.Account }).ToListAsync();
        var map = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
        foreach (var item in items)
        {
            item.CreatedName = map.GetValueOrDefault(item.CreatedBy);
        }
    }
}
