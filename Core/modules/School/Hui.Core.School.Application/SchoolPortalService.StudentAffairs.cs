using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;

namespace Hui.Core.School;

public sealed partial class SchoolPortalService
{
    public async Task<PageResult<SchoolStudentAwardDisciplineDto>> GetStudentAwardDisciplinesAsync(Guid userId, SchoolStudentAffairsQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var status = AffairsFilter(input.Status, ["PUBLISHED", "REVOKED"]);
        var type = AffairsFilter(input.RecordType, ["AWARD", "DISCIPLINE"]);
        RefAsync<int> total = 0;
        var items = await StudentAwardQuery(student)
            .WhereIF(status != null, x => x.Status == status)
            .WhereIF(type != null, x => x.RecordType == type)
            .OrderBy(x => x.PublishedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolStudentAwardDisciplineDto?> GetStudentAwardDisciplineAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await StudentAwardQuery(student).Where(x => x.Id == id).FirstAsync();
    }

    public async Task<List<SchoolStudentAwardActionDto>> GetStudentAwardActionsAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        if (!await db.Queryable<SchoolAwardDiscipline>().AnyAsync(x => x.Id == id && x.SchoolId == student.SchoolId
            && x.StudentId == student.Id && (x.Status == "PUBLISHED" || x.Status == "REVOKED")))
            throw new UserFriendlyException("奖惩记录不存在或不可见。");
        return await db.Queryable<SchoolAwardDisciplineAction>()
            .Where(x => x.RecordId == id && x.SchoolId == student.SchoolId && (x.ActionType == "PUBLISH" || x.ActionType == "REVOKE"))
            .OrderBy(x => x.Revision)
            .Select(x => new SchoolStudentAwardActionDto { ActionType = x.ActionType, Revision = x.Revision, Reason = x.Reason, CreatedAt = x.CreatedAt })
            .ToListAsync();
    }

    public async Task<PageResult<SchoolStudentAcademicChangeDto>> GetStudentAcademicChangesAsync(Guid userId, SchoolStudentAcademicChangeQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var status = AffairsFilter(input.Status, ["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
        RefAsync<int> total = 0;
        var items = await StudentAcademicChangeQuery(student).WhereIF(status != null, x => x.Status == status)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolStudentAcademicChangeDto?> GetStudentAcademicChangeAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await StudentAcademicChangeQuery(student).Where(x => x.Id == id).FirstAsync();
    }

    private ISugarQueryable<SchoolStudentAwardDisciplineDto> StudentAwardQuery(SchoolStudent student) => db.Queryable<SchoolAwardDiscipline>()
        .Where(x => x.SchoolId == student.SchoolId && x.StudentId == student.Id && (x.Status == "PUBLISHED" || x.Status == "REVOKED"))
        .Select(x => new SchoolStudentAwardDisciplineDto
        {
            Id = x.Id, RecordType = x.RecordType, Code = x.Code, Title = x.Title, Reason = x.Reason,
            EffectiveDate = x.EffectiveDate, Status = x.Status, Revision = x.Revision, PublishedAt = x.PublishedAt, RevokedAt = x.RevokedAt
        }).MergeTable();

    private ISugarQueryable<SchoolStudentAcademicChangeDto> StudentAcademicChangeQuery(SchoolStudent student) => db.Queryable<SchoolAcademicChange>()
        .Where(x => x.SchoolId == student.SchoolId && x.StudentId == student.Id)
        .Select(x => new SchoolStudentAcademicChangeDto
        {
            Id = x.Id, ChangeType = x.ChangeType, OldStatus = x.OldStatus, NewStatus = x.NewStatus,
            OldClassId = x.OldClassId, NewClassId = x.NewClassId, Reason = x.Reason, Status = x.Status,
            CreatedAt = x.CreatedAt, ReviewedAt = x.ReviewedAt, ReviewComment = x.ReviewComment
        }).MergeTable();

    private static string? AffairsFilter(string? value, string[] allowed)
    {
        var normalized = string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToUpperInvariant();
        if (normalized != null && !allowed.Contains(normalized)) throw new UserFriendlyException("筛选类型或状态不合法。");
        return normalized;
    }
}
