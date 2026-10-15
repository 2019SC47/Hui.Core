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

public sealed class SchoolAcademicChangeAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SchoolAcademicChangeDto>> GetListAsync(SchoolAcademicChangeQuery input)
    {
        if (input.SchoolId == Guid.Empty) throw new UserFriendlyException("学校ID不能为空。");
        var status = input.Status?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolAcademicChange>().Where(x => x.SchoolId == input.SchoolId)
            .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id)
            .Select(x => new SchoolAcademicChangeDto { Id = x.Id, SchoolId = x.SchoolId, StudentId = x.StudentId,
                ChangeType = x.ChangeType, OldStatus = x.OldStatus, NewStatus = x.NewStatus, OldClassId = x.OldClassId,
                NewClassId = x.NewClassId, Reason = x.Reason, Status = x.Status, Revision = x.Revision,
                CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt, ReviewedBy = x.ReviewedBy,
                ReviewedAt = x.ReviewedAt, ReviewComment = x.ReviewComment }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillNamesAsync(items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolAcademicChangeDto?> GetAsync(Guid schoolId, Guid id)
    {
        var item = await db.Queryable<SchoolAcademicChange>()
            .Where(x => x.Id == id && x.SchoolId == schoolId)
            .Select(x => new SchoolAcademicChangeDto { Id = x.Id, SchoolId = x.SchoolId, StudentId = x.StudentId,
                ChangeType = x.ChangeType, OldStatus = x.OldStatus, NewStatus = x.NewStatus, OldClassId = x.OldClassId,
                NewClassId = x.NewClassId, Reason = x.Reason, Status = x.Status, Revision = x.Revision,
                CreatedBy = x.CreatedBy, CreatedAt = x.CreatedAt, ReviewedBy = x.ReviewedBy,
                ReviewedAt = x.ReviewedAt, ReviewComment = x.ReviewComment }).FirstAsync();
        if (item != null) await FillNamesAsync([item]);
        return item;
    }

    private async Task FillNamesAsync(List<SchoolAcademicChangeDto> items)
    {
        if (items.Count == 0) return;
        var studentIds = items.Select(x => x.StudentId).Distinct().ToArray();
        var classIds = items.Select(x => x.OldClassId)
            .Concat(items.Where(x => x.NewClassId.HasValue).Select(x => x.NewClassId!.Value)).Distinct().ToArray();
        var userIds = items.Select(x => x.CreatedBy)
            .Concat(items.Where(x => x.ReviewedBy.HasValue).Select(x => x.ReviewedBy!.Value))
            .Where(x => x != Guid.Empty).Distinct().ToArray();

        var students = await db.Queryable<SchoolStudent>().Where(x => studentIds.Contains(x.Id))
            .Select(x => new { x.Id, x.SchoolId, x.StudentNo, x.Name }).ToListAsync();
        var classes = await db.Queryable<SchoolClass>().Where(x => classIds.Contains(x.Id))
            .Select(x => new { x.Id, x.SchoolId, x.Name }).ToListAsync();
        var users = userIds.Length > 0
            ? await db.Queryable<SUser>().LeftJoin<SUserInfo>((u, info) => u.Id == info.UserId)
                .Where((u, info) => userIds.Contains(u.Id))
                .Select((u, info) => new { u.Id, info.Name, info.Nickname, u.LoginName, u.Account }).ToListAsync()
            : [];

        var studentMap = students.ToDictionary(x => x.Id);
        var classMap = classes.ToDictionary(x => x.Id);
        var userMap = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));

        foreach (var item in items)
        {
            if (studentMap.TryGetValue(item.StudentId, out var student) && student.SchoolId == item.SchoolId)
            {
                item.StudentNo = student.StudentNo;
                item.StudentName = student.Name;
            }
            if (classMap.TryGetValue(item.OldClassId, out var oldClass) && oldClass.SchoolId == item.SchoolId)
                item.OldClassName = oldClass.Name;
            if (item.NewClassId.HasValue && classMap.TryGetValue(item.NewClassId.Value, out var newClass) && newClass.SchoolId == item.SchoolId)
                item.NewClassName = newClass.Name;
            item.CreatedName = userMap.GetValueOrDefault(item.CreatedBy);
            if (item.ReviewedBy.HasValue)
                item.ReviewedName = userMap.GetValueOrDefault(item.ReviewedBy.Value);
        }
    }

    public async Task<Guid> CreateAsync(Guid userId, CreateSchoolAcademicChangeInput input)
    {
        var kind = input.ChangeType.Trim().ToUpperInvariant();
        var reason = input.Reason.Trim();
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("异动原因不能为空。");
        var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == input.StudentId && x.SchoolId == input.SchoolId && x.Enabled).FirstAsync();
        if (student == null) throw new UserFriendlyException("学生不存在、不属于当前学校或已停用。");
        var newStatus = kind switch
        {
            "SUSPEND" when student.Status == "ACTIVE" => "SUSPENDED",
            "RESUME" when student.Status == "SUSPENDED" => "ACTIVE",
            "WITHDRAW" when student.Status is "ACTIVE" or "SUSPENDED" => "WITHDRAWN",
            "TRANSFER" when student.Status == "ACTIVE" => "ACTIVE",
            _ => throw new UserFriendlyException("异动类型或当前学籍状态不支持该操作。")
        };
        if (kind == "TRANSFER")
        {
            if (!input.NewClassId.HasValue || input.NewClassId == student.ClassId)
                throw new UserFriendlyException("转班/转专业必须指定不同的目标行政班。");
            await GetTargetClassAsync(input.SchoolId, input.NewClassId.Value);
        }
        else if (input.NewClassId.HasValue) throw new UserFriendlyException("只有转班/转专业可以指定目标行政班。");
        await unitOfWork.BeginAsync();
        try
        {
            if (await db.Updateable<SchoolStudent>().SetColumns(x => x.AcademicRevision == x.AcademicRevision + 1)
                .Where(x => x.Id == student.Id && x.SchoolId == input.SchoolId && x.Enabled &&
                    x.AcademicRevision == student.AcademicRevision && x.Status == student.Status).ExecuteCommandAsync() == 0)
                throw new UserFriendlyException("学生档案已变化，请刷新后重试。");
            if (await db.Queryable<SchoolAcademicChange>().AnyAsync(x => x.StudentId == student.Id && x.Status == "PENDING"))
                throw new UserFriendlyException("该学生已有待审核学籍异动。");
            var id = IdGenerator.New();
            await db.Insertable(new SchoolAcademicChange { Id = id, SchoolId = input.SchoolId, StudentId = student.Id,
                ChangeType = kind, OldStatus = student.Status, NewStatus = newStatus, OldClassId = student.ClassId,
                NewClassId = input.NewClassId, StudentRevision = student.AcademicRevision + 1,
                Reason = reason, CreatedBy = userId, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task ReviewAsync(Guid id, Guid userId, ReviewSchoolAcademicChangeInput input)
    {
        var decision = input.Decision.Trim().ToUpperInvariant();
        var comment = string.IsNullOrWhiteSpace(input.Comment) ? null : input.Comment.Trim();
        if (input.CommandId == Guid.Empty || decision is not ("APPROVE" or "REJECT") || decision == "REJECT" && comment == null)
            throw new UserFriendlyException("审核命令ID和决定必须合法，驳回须填写理由。");
        var status = decision == "APPROVE" ? "APPROVED" : "REJECTED";
        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<SchoolAcademicChange>()
                .SetColumns(x => new SchoolAcademicChange { Status = status, Revision = x.Revision + 1,
                    ReviewCommandId = input.CommandId, ReviewedBy = userId, ReviewedAt = now, ReviewComment = comment })
                .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.Status == "PENDING" && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            var change = await db.Queryable<SchoolAcademicChange>().Where(x => x.Id == id && x.SchoolId == input.SchoolId).FirstAsync();
            if (changed == 0)
            {
                if (change?.ReviewCommandId == input.CommandId && change.ReviewedBy == userId && change.Status == status && change.ReviewComment == comment)
                { await unitOfWork.CommitAsync(); return; }
                throw new UserFriendlyException("异动不存在、版本冲突或已处理。");
            }
            if (decision == "APPROVE")
            {
                var student = await db.Queryable<SchoolStudent>().Where(x => x.Id == change.StudentId && x.SchoolId == input.SchoolId).FirstAsync();
                if (student == null) throw new UserFriendlyException("学生档案已失效。");
                var target = change.NewClassId.HasValue ? await GetTargetClassAsync(input.SchoolId, change.NewClassId.Value) : null;
                var updated = await db.Updateable<SchoolStudent>().SetColumns(x => new SchoolStudent
                {
                    Status = change.NewStatus, ClassId = target == null ? student.ClassId : target.Id,
                    DepartmentId = target == null ? student.DepartmentId : target.DepartmentId,
                    MajorId = target == null ? student.MajorId : target.MajorId,
                    GradeId = target == null ? student.GradeId : target.GradeId,
                    AcademicRevision = x.AcademicRevision + 1, UpdatedAt = now
                }).Where(x => x.Id == student.Id && x.SchoolId == input.SchoolId && x.Enabled &&
                    x.Status == change.OldStatus && x.ClassId == change.OldClassId && x.AcademicRevision == change.StudentRevision).ExecuteCommandAsync();
                if (updated == 0) throw new UserFriendlyException("学籍已变化，不能按旧快照批准。");
            }
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task CancelAsync(Guid id, Guid userId, CancelSchoolAcademicChangeInput input)
    {
        var changed = await db.Updateable<SchoolAcademicChange>()
            .SetColumns(x => new SchoolAcademicChange { Status = "CANCELLED", Revision = x.Revision + 1 })
            .Where(x => x.Id == id && x.SchoolId == input.SchoolId && x.CreatedBy == userId &&
                x.Status == "PENDING" && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("异动不存在、非本人申请、版本冲突或已处理。");
    }

    private async Task<SchoolClass> GetTargetClassAsync(Guid schoolId, Guid id)
    {
        var target = await db.Queryable<SchoolClass>().Where(x => x.Id == id && x.SchoolId == schoolId && x.Enabled).FirstAsync();
        if (target == null) throw new UserFriendlyException("目标行政班不属于当前学校或已停用。");
        if (!await db.Queryable<SchoolMajor>().AnyAsync(x => x.Id == target.MajorId && x.SchoolId == schoolId && x.DepartmentId == target.DepartmentId && x.Enabled) ||
            !await db.Queryable<SchoolGrade>().AnyAsync(x => x.Id == target.GradeId && x.SchoolId == schoolId && x.Enabled) ||
            !await db.Queryable<SchoolDepartment>().AnyAsync(x => x.Id == target.DepartmentId && x.SchoolId == schoolId && x.Enabled))
            throw new UserFriendlyException("目标行政班的院系、专业或年级已失效。");
        return target;
    }
}
