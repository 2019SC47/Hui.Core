using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolTeachingAdminService(ISqlSugarClient db) : ITransientDependency
{
    public Task<PageResult<SchoolCourseOfferingDto>> GetOfferingsAsync(SchoolCourseOfferingAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolCourseOffering>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
                .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
                .WhereIF(input.CourseId.HasValue, x => x.CourseId == input.CourseId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new SchoolCourseOfferingDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, DepartmentId = x.DepartmentId,
                    CourseId = x.CourseId, Code = x.Code, Name = x.Name, Capacity = x.Capacity,
                    StartWeek = x.StartWeek, EndWeek = x.EndWeek, EnrollmentEnabled = x.EnrollmentEnabled,
                    Status = x.Status, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveOfferingAsync(SaveSchoolCourseOfferingInput input)
    {
        if (input.EndWeek < input.StartWeek) throw new UserFriendlyException("结束周不能早于开始周。");
        await EnsureSchoolAsync(input.SchoolId);
        await EnsureTermAsync(input.SchoolId, input.TermId);
        await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId);
        if (!await db.Queryable<SchoolCourse>().AnyAsync(x => x.Id == input.CourseId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("课程不存在或不属于当前学校。");

        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolCourseOffering>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("开课计划不存在。");
        if (await db.Queryable<SchoolCourseOffering>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.TermId == input.TermId && x.Code == code))
            throw new UserFriendlyException("当前学期下开课编码已存在。");

        var entity = new SchoolCourseOffering
        {
            Id = id, SchoolId = input.SchoolId, TermId = input.TermId, DepartmentId = input.DepartmentId,
            CourseId = input.CourseId, Code = code, Name = Require(input.Name, "开课名称不能为空。"),
            Capacity = input.Capacity, StartWeek = input.StartWeek, EndWeek = input.EndWeek,
            EnrollmentEnabled = input.EnrollmentEnabled, Status = NormalizeCode(input.Status)
        };
        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            entity.UpdatedAt = DateTime.UtcNow;
            await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteOfferingAsync(Guid id)
    {
        if (await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.OfferingId == id))
            throw new UserFriendlyException("开课计划已有教学班，不能删除。");
        await db.Deleteable<SchoolCourseOffering>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<PageResult<SchoolTeachingClassDto>> GetClassesAsync(SchoolTeachingClassAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolTeachingClass>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
                .WhereIF(input.OfferingId.HasValue, x => x.OfferingId == input.OfferingId.Value)
                .WhereIF(input.TeacherId.HasValue, x => x.TeacherId == input.TeacherId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .Select(x => new SchoolTeachingClassDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, OfferingId = x.OfferingId,
                    TeacherId = x.TeacherId, Code = x.Code, Name = x.Name, Capacity = x.Capacity,
                    Status = x.Status, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveClassAsync(SaveSchoolTeachingClassInput input)
    {
        var offering = await db.Queryable<SchoolCourseOffering>().Where(x => x.Id == input.OfferingId).FirstAsync();
        if (offering == null || offering.SchoolId != input.SchoolId || offering.TermId != input.TermId)
            throw new UserFriendlyException("开课计划不存在或与学校、学期不一致。");
        if (!await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.TeacherId && x.SchoolId == input.SchoolId && x.Enabled))
            throw new UserFriendlyException("任课教师不存在、已停用或不属于当前学校。");
        if (offering.Capacity > 0 && input.Capacity > offering.Capacity)
            throw new UserFriendlyException("教学班容量不能大于开课计划容量。");

        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("教学班不存在。");
        if (await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.TermId == input.TermId && x.Code == code))
            throw new UserFriendlyException("当前学期下教学班编码已存在。");

        var entity = new SchoolTeachingClass
        {
            Id = id, SchoolId = input.SchoolId, TermId = input.TermId, OfferingId = input.OfferingId,
            TeacherId = input.TeacherId, Code = code, Name = Require(input.Name, "教学班名称不能为空。"),
            Capacity = input.Capacity, Status = NormalizeCode(input.Status)
        };
        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            entity.UpdatedAt = DateTime.UtcNow;
            await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public async Task DeleteClassAsync(Guid id)
    {
        var inUse = await db.Queryable<SchoolSchedule>().AnyAsync(x => x.TeachingClassId == id) ||
                    await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x => x.TeachingClassId == id);
        if (inUse) throw new UserFriendlyException("教学班已有课表或选课记录，不能删除。");
        await db.Deleteable<SchoolTeachingClass>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<PageResult<SchoolScheduleDto>> GetSchedulesAsync(SchoolScheduleAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolSchedule>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId.Value)
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(input.TeacherId.HasValue, x => x.TeacherId == input.TeacherId.Value)
                .WhereIF(input.ClassroomId.HasValue, x => x.ClassroomId == input.ClassroomId.Value)
                .WhereIF(input.DayOfWeek.HasValue, x => x.DayOfWeek == input.DayOfWeek.Value)
                .OrderBy(x => x.DayOfWeek)
                .OrderBy(x => x.StartSection)
                .Select(x => new SchoolScheduleDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, TermId = x.TermId, TeachingClassId = x.TeachingClassId,
                    TeacherId = x.TeacherId, ClassroomId = x.ClassroomId, DayOfWeek = x.DayOfWeek,
                    StartSection = x.StartSection, EndSection = x.EndSection, StartWeek = x.StartWeek,
                    EndWeek = x.EndWeek, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveScheduleAsync(SaveSchoolScheduleInput input)
    {
        if (input.EndSection < input.StartSection) throw new UserFriendlyException("结束节次不能早于开始节次。");
        if (input.EndWeek < input.StartWeek) throw new UserFriendlyException("结束周不能早于开始周。");

        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == input.TeachingClassId).FirstAsync();
        if (teachingClass == null || teachingClass.SchoolId != input.SchoolId || teachingClass.TermId != input.TermId)
            throw new UserFriendlyException("教学班不存在或与学校、学期不一致。");
        if (teachingClass.TeacherId != input.TeacherId)
            throw new UserFriendlyException("排课教师必须与教学班任课教师一致。");
        if (!await db.Queryable<SchoolClassroom>().AnyAsync(x => x.Id == input.ClassroomId && x.SchoolId == input.SchoolId && x.Enabled))
            throw new UserFriendlyException("教室不存在、已停用或不属于当前学校。");

        var id = input.Id ?? IdGenerator.New();
        var overlaps = await db.Queryable<SchoolSchedule>()
            .Where(x => x.Id != id && x.TermId == input.TermId && x.DayOfWeek == input.DayOfWeek)
            .Where(x => x.StartWeek <= input.EndWeek && x.EndWeek >= input.StartWeek)
            .Where(x => x.StartSection <= input.EndSection && x.EndSection >= input.StartSection)
            .Select(x => new { x.TeacherId, x.ClassroomId, x.TeachingClassId })
            .ToListAsync();
        if (overlaps.Any(x => x.TeacherId == input.TeacherId))
            throw new UserFriendlyException("任课教师在该时间段已有课程。");
        if (overlaps.Any(x => x.ClassroomId == input.ClassroomId))
            throw new UserFriendlyException("教室在该时间段已被占用。");
        if (overlaps.Any(x => x.TeachingClassId == input.TeachingClassId))
            throw new UserFriendlyException("教学班在该时间段已有课程。");

        var exists = input.Id.HasValue && await db.Queryable<SchoolSchedule>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("课表记录不存在。");
        var entity = new SchoolSchedule
        {
            Id = id, SchoolId = input.SchoolId, TermId = input.TermId, TeachingClassId = input.TeachingClassId,
            TeacherId = input.TeacherId, ClassroomId = input.ClassroomId, DayOfWeek = input.DayOfWeek,
            StartSection = input.StartSection, EndSection = input.EndSection, StartWeek = input.StartWeek, EndWeek = input.EndWeek
        };
        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            entity.UpdatedAt = DateTime.UtcNow;
            await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
        }
        return id;
    }

    public Task DeleteScheduleAsync(Guid id) => db.Deleteable<SchoolSchedule>().Where(x => x.Id == id).ExecuteCommandAsync();

    public Task<PageResult<SchoolEnrollmentDto>> GetEnrollmentsAsync(SchoolEnrollmentAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolTeachingClassStudent>()
                .WhereIF(input.TeachingClassId.HasValue, x => x.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(input.StudentId.HasValue, x => x.StudentId == input.StudentId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .OrderBy(x => x.EnrolledAt, OrderByType.Desc)
                .Select(x => new SchoolEnrollmentDto
                {
                    Id = x.Id, TeachingClassId = x.TeachingClassId, StudentId = x.StudentId,
                    Status = x.Status, EnrolledAt = x.EnrolledAt, DroppedAt = x.DroppedAt
                }), input);

    public async Task<Guid> EnrollAsync(SaveSchoolEnrollmentInput input)
    {
        var teachingClass = await db.Queryable<SchoolTeachingClass>().Where(x => x.Id == input.TeachingClassId).FirstAsync();
        if (teachingClass == null) throw new UserFriendlyException("教学班不存在。");
        var offering = await db.Queryable<SchoolCourseOffering>().Where(x => x.Id == teachingClass.OfferingId).FirstAsync();
        if (offering == null || !offering.EnrollmentEnabled) throw new UserFriendlyException("当前开课计划未开放选课。");
        if (!await db.Queryable<SchoolStudent>().AnyAsync(x => x.Id == input.StudentId && x.SchoolId == teachingClass.SchoolId && x.Enabled))
            throw new UserFriendlyException("学生不存在、已停用或不属于当前学校。");

        var existing = await db.Queryable<SchoolTeachingClassStudent>()
            .Where(x => x.TeachingClassId == input.TeachingClassId && x.StudentId == input.StudentId)
            .FirstAsync();
        if (existing != null && existing.Status == "ACTIVE") throw new UserFriendlyException("学生已在该教学班中。");

        if (teachingClass.Capacity > 0)
        {
            var count = await db.Queryable<SchoolTeachingClassStudent>()
                .CountAsync(x => x.TeachingClassId == input.TeachingClassId && x.Status == "ACTIVE");
            if (count >= teachingClass.Capacity) throw new UserFriendlyException("教学班人数已满。");
        }

        if (existing != null)
        {
            await db.Updateable<SchoolTeachingClassStudent>()
                .SetColumns(x => new SchoolTeachingClassStudent { Status = "ACTIVE", EnrolledAt = DateTime.UtcNow, DroppedAt = null })
                .Where(x => x.Id == existing.Id)
                .ExecuteCommandAsync();
            return existing.Id;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SchoolTeachingClassStudent
        {
            Id = id, TeachingClassId = input.TeachingClassId, StudentId = input.StudentId,
            Status = "ACTIVE", EnrolledAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task DropEnrollmentAsync(Guid id)
    {
        var row = await db.Queryable<SchoolTeachingClassStudent>().Where(x => x.Id == id).FirstAsync();
        if (row == null) throw new UserFriendlyException("选课记录不存在。");
        if (row.Status == "DROPPED") return;
        await db.Updateable<SchoolTeachingClassStudent>()
            .SetColumns(x => new SchoolTeachingClassStudent { Status = "DROPPED", DroppedAt = DateTime.UtcNow })
            .Where(x => x.Id == id)
            .ExecuteCommandAsync();
    }

    private async Task<PageResult<TDto>> PageAsync<TDto>(ISugarQueryable<TDto> query, PageRequest input)
    {
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<TDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    private async Task EnsureSchoolAsync(Guid schoolId)
    {
        if (!await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == schoolId)) throw new UserFriendlyException("学校不存在。");
    }

    private async Task EnsureTermAsync(Guid schoolId, Guid termId)
    {
        if (!await db.Queryable<SchoolTerm>().AnyAsync(x => x.Id == termId && x.SchoolId == schoolId))
            throw new UserFriendlyException("学期不存在或不属于当前学校。");
    }

    private async Task EnsureDepartmentAsync(Guid schoolId, Guid departmentId)
    {
        if (!await db.Queryable<SchoolDepartment>().AnyAsync(x => x.Id == departmentId && x.SchoolId == schoolId))
            throw new UserFriendlyException("学院/系部不存在或不属于当前学校。");
    }

    private static string NormalizeCode(string value) => Require(value, "编码不能为空。").ToUpperInvariant();
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
}
