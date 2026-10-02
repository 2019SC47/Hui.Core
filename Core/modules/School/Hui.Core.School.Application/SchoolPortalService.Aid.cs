using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;

namespace Hui.Core.School;

public sealed partial class SchoolPortalService
{
    public async Task<PageResult<SchoolStudentAidProgramDto>> GetStudentAidProgramsAsync(Guid userId, SchoolStudentAidQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        RefAsync<int> total = 0;
        var items = await StudentAidProgramQuery(student.SchoolId).WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId)
            .WhereIF(input.ProgramId.HasValue, x => x.Id == input.ProgramId).OrderBy(x => x.Id, OrderByType.Desc)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolStudentAidProgramDto?> GetStudentAidProgramAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await StudentAidProgramQuery(student.SchoolId).Where(x => x.Id == id).FirstAsync();
    }

    public async Task<Guid> SubmitStudentAidAsync(Guid userId, SubmitSchoolAidInput input)
    {
        if (input.ProgramId == Guid.Empty || string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Trim().Length > 1000)
            throw new UserFriendlyException("请选择项目并填写申请原因（最多1000字）。");
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        var reason = input.Reason.Trim();
        await unitOfWork.BeginAsync();
        try
        {
            await LockStudentAidProgramAsync(student.SchoolId, input.ProgramId);
            var existing = await db.Queryable<SchoolAidApplication>().Where(x => x.ProgramId == input.ProgramId && x.StudentId == student.Id && x.SchoolId == student.SchoolId).FirstAsync();
            if (existing != null)
            {
                if (existing.CreatedBy != userId || existing.Reason != reason || existing.Status != "PENDING")
                    throw new UserFriendlyException("每名学生每个项目只能申请一次，已有申请不能重复提交或替换原因。");
                await unitOfWork.CommitAsync();
                return existing.Id;
            }
            var program = await db.Queryable<SchoolAidProgram>().InSingleAsync(input.ProgramId);
            var now = DateTime.UtcNow;
            if (program.Status != "OPEN" || now < program.StartsAt || now >= program.EndsAt)
                throw new UserFriendlyException("当前项目不在申请开放时间内。");
            if (await db.Updateable<SchoolStudent>().SetColumns(x => x.UpdatedAt == now)
                .Where(x => x.Id == student.Id && x.SchoolId == student.SchoolId && x.Enabled && x.Status == "ACTIVE").ExecuteCommandAsync() != 1
                || !await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == student.SchoolId && x.Enabled))
                throw new UserFriendlyException("当前学生不在读、已停用或学校已停用。");
            var id = IdGenerator.New();
            await db.Insertable(new SchoolAidApplication
            {
                Id = id, SchoolId = student.SchoolId, ProgramId = input.ProgramId, StudentId = student.Id,
                Reason = reason, CreatedBy = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return id;
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public async Task<PageResult<SchoolStudentAidApplicationDto>> GetStudentAidApplicationsAsync(Guid userId, SchoolStudentAidQuery input)
    {
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        RefAsync<int> total = 0;
        var items = await StudentAidApplicationQuery(student).WhereIF(input.ProgramId.HasValue, x => x.ProgramId == input.ProgramId)
            .OrderBy(x => x.Id, OrderByType.Desc).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<SchoolStudentAidApplicationDto?> GetStudentAidApplicationAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        return await StudentAidApplicationQuery(student).Where(x => x.Id == id).FirstAsync();
    }

    public async Task<List<SchoolStudentAidActionDto>> GetStudentAidActionsAsync(Guid userId, Guid id, Guid? schoolId)
    {
        var (_, student) = await ResolveStudentAsync(userId, schoolId);
        if (!await db.Queryable<SchoolAidApplication>().AnyAsync(x => x.Id == id && x.SchoolId == student.SchoolId && x.StudentId == student.Id))
            throw new UserFriendlyException("申请不存在或不属于本人。");
        return await db.Queryable<SchoolAidApplicationAction>().Where(x => x.ApplicationId == id && x.SchoolId == student.SchoolId)
            .OrderBy(x => x.Revision).Select(x => new SchoolStudentAidActionDto
            { ActionType = x.ActionType, Status = x.Status, Revision = x.Revision, AwardedAmount = x.AwardedAmount, Reason = x.Reason, CreatedAt = x.CreatedAt })
            .ToListAsync();
    }

    public async Task<SchoolStudentAidCancelResult> CancelStudentAidAsync(Guid userId, Guid id, CancelSchoolStudentAidInput input)
    {
        var reason = string.IsNullOrWhiteSpace(input.Reason) ? null : input.Reason.Trim();
        if (input.CommandId == Guid.Empty || input.ExpectedRevision < 0 || reason?.Length > 1000)
            throw new UserFriendlyException("命令ID、版本或原因不合法。");
        var (_, student) = await ResolveStudentAsync(userId, input.SchoolId);
        await unitOfWork.BeginAsync();
        try
        {
            var application = await db.Queryable<SchoolAidApplication>().Where(x => x.Id == id && x.SchoolId == student.SchoolId && x.StudentId == student.Id)
                .FirstAsync() ?? throw new UserFriendlyException("申请不存在或不属于本人。");
            await LockStudentAidProgramAsync(student.SchoolId, application.ProgramId);
            var prior = await db.Queryable<SchoolAidApplicationAction>().Where(x => x.ApplicationId == id && x.SchoolId == student.SchoolId && x.CommandId == input.CommandId).FirstAsync();
            if (prior != null)
            {
                if (prior.OperatorId != userId || prior.ActionType != "CANCEL" || prior.ExpectedRevision != input.ExpectedRevision || prior.Reason != reason)
                    throw new UserFriendlyException("命令ID已经用于不同操作。");
                await unitOfWork.CommitAsync();
                return new(id, prior.Revision, prior.Status, true);
            }
            var now = DateTime.UtcNow;
            var changed = await db.Updateable<SchoolAidApplication>().SetColumns(x => new SchoolAidApplication { Status = "CANCELLED", Revision = x.Revision + 1 })
                .Where(x => x.Id == id && x.SchoolId == student.SchoolId && x.StudentId == student.Id && x.Status == "PENDING" && x.Revision == input.ExpectedRevision).ExecuteCommandAsync();
            if (changed != 1) throw new UserFriendlyException("申请已处理或版本冲突。");
            await db.Insertable(new SchoolAidApplicationAction
            {
                Id = IdGenerator.New(), SchoolId = student.SchoolId, ApplicationId = id, CommandId = input.CommandId,
                ActionType = "CANCEL", ExpectedRevision = input.ExpectedRevision, Revision = input.ExpectedRevision + 1,
                Status = "CANCELLED", Reason = reason, OperatorId = userId, CreatedAt = now
            }).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
            return new(id, input.ExpectedRevision + 1, "CANCELLED", false);
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    private async Task LockStudentAidProgramAsync(Guid schoolId, Guid id)
    {
        if (await db.Updateable<SchoolAidProgram>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
            .Where(x => x.Id == id && x.SchoolId == schoolId).ExecuteCommandAsync() != 1) throw new UserFriendlyException("项目不存在或不属于当前学校。");
    }

    private ISugarQueryable<SchoolStudentAidProgramDto> StudentAidProgramQuery(Guid schoolId) => db.Queryable<SchoolAidProgram>()
        .Where(x => x.SchoolId == schoolId && (x.Status == "OPEN" || x.Status == "CLOSED"))
        .Select(x => new SchoolStudentAidProgramDto
        {
            Id = x.Id, TermId = x.TermId, Code = x.Code, Name = x.Name, Description = x.Description,
            AmountPerPerson = x.AmountPerPerson, StartsAt = x.StartsAt, EndsAt = x.EndsAt, Status = x.Status
        }).MergeTable();

    private ISugarQueryable<SchoolStudentAidApplicationDto> StudentAidApplicationQuery(SchoolStudent student) => db.Queryable<SchoolAidApplication, SchoolAidProgram>(
        (application, program) => new JoinQueryInfos(JoinType.Inner, application.ProgramId == program.Id && application.SchoolId == program.SchoolId))
        .Where((application, program) => application.SchoolId == student.SchoolId && application.StudentId == student.Id)
        .Select((application, program) => new SchoolStudentAidApplicationDto
        {
            Id = application.Id, ProgramId = application.ProgramId, ProgramName = program.Name, Reason = application.Reason,
            Status = application.Status, Revision = application.Revision, AwardedAmount = application.AwardedAmount,
            CreatedAt = application.CreatedAt, ReviewedAt = application.ReviewedAt
        }).MergeTable();
}
