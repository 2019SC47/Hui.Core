using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolTeachingAdminService(ISqlSugarClient db) : ITransientDependency
{
    public Task<PageResult<SchoolOptionDto>> GetOfferingOptionsAsync(SchoolCourseOfferingAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolCourseOffering>()
                .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId!.Value)
                .WhereIF(input.TermId.HasValue, x => x.TermId == input.TermId!.Value)
                .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId!.Value)
                .WhereIF(input.CourseId.HasValue, x => x.CourseId == input.CourseId!.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), x => x.Status == input.Status!.Trim().ToUpper())
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.Code)
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name }), input);

    public async Task<PageResult<SchoolCourseOfferingDto>> GetOfferingsAsync(SchoolCourseOfferingAdminQuery input)
    {
        var page = await PageAsync(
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

        if (page.Items.Count == 0) return page;
        var termIds = page.Items.Select(x => x.TermId).Distinct().ToList();
        var departmentIds = page.Items.Select(x => x.DepartmentId).Distinct().ToList();
        var courseIds = page.Items.Select(x => x.CourseId).Distinct().ToList();
        var terms = await db.Queryable<SchoolTerm>().Where(x => termIds.Contains(x.Id))
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.AcademicYear, Name = x.Name }).ToListAsync();
        var departments = await db.Queryable<SchoolDepartment>().Where(x => departmentIds.Contains(x.Id))
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name }).ToListAsync();
        var courses = await db.Queryable<SchoolCourse>().Where(x => courseIds.Contains(x.Id))
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name }).ToListAsync();
        var termMap = terms.ToDictionary(x => x.Id);
        var departmentMap = departments.ToDictionary(x => x.Id);
        var courseMap = courses.ToDictionary(x => x.Id);
        foreach (var item in page.Items)
        {
            if (termMap.TryGetValue(item.TermId, out var term)) item.TermName = term.Name;
            if (departmentMap.TryGetValue(item.DepartmentId, out var department)) item.DepartmentName = department.Name;
            if (courseMap.TryGetValue(item.CourseId, out var course))
            {
                item.CourseCode = course.Code;
                item.CourseName = course.Name;
            }
        }
        return page;
    }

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

    public async Task<PageResult<SchoolTeachingClassDto>> GetClassesAsync(SchoolTeachingClassAdminQuery input)
    {
        var page = await PageAsync(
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

        var termIds = page.Items.Select(x => x.TermId).Distinct().ToList();
        var offeringIds = page.Items.Select(x => x.OfferingId).Distinct().ToList();
        var teacherIds = page.Items.Select(x => x.TeacherId).Distinct().ToList();
        var terms = termIds.Count == 0
            ? []
            : await db.Queryable<SchoolTerm>().Where(x => termIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.AcademicYear, Name = x.Name }).ToListAsync();
        var offerings = offeringIds.Count == 0
            ? []
            : await db.Queryable<SchoolCourseOffering>().Where(x => offeringIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name }).ToListAsync();
        var teachers = teacherIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeacher>().Where(x => teacherIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.EmployeeNo, Name = x.Name }).ToListAsync();
        var termMap = terms.ToDictionary(x => x.Id);
        var offeringMap = offerings.ToDictionary(x => x.Id);
        var teacherMap = teachers.ToDictionary(x => x.Id);

        foreach (var item in page.Items)
        {
            if (termMap.TryGetValue(item.TermId, out var term)) item.TermName = term.Name;
            if (offeringMap.TryGetValue(item.OfferingId, out var offering))
            {
                item.OfferingCode = offering.Code;
                item.OfferingName = offering.Name;
            }
            if (teacherMap.TryGetValue(item.TeacherId, out var teacher))
            {
                item.TeacherNo = teacher.Code;
                item.TeacherName = teacher.Name;
            }
        }

        return page;
    }

    public Task<PageResult<SchoolTeachingClassOptionDto>> GetClassOptionsAsync(SchoolTeachingClassAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolTeachingClass>()
                .InnerJoin<SchoolTeacher>((teachingClass, teacher) => teachingClass.TeacherId == teacher.Id)
                .InnerJoin<SchoolCourseOffering>((teachingClass, teacher, offering) => teachingClass.OfferingId == offering.Id)
                .WhereIF(input.Id.HasValue, (teachingClass, teacher, offering) => teachingClass.Id == input.Id!.Value)
                .WhereIF(input.SchoolId.HasValue, (teachingClass, teacher, offering) => teachingClass.SchoolId == input.SchoolId!.Value)
                .WhereIF(input.TermId.HasValue, (teachingClass, teacher, offering) => teachingClass.TermId == input.TermId!.Value)
                .WhereIF(input.OfferingId.HasValue, (teachingClass, teacher, offering) => teachingClass.OfferingId == input.OfferingId!.Value)
                .WhereIF(input.TeacherId.HasValue, (teachingClass, teacher, offering) => teachingClass.TeacherId == input.TeacherId!.Value)
                .WhereIF(input.EnrollmentEnabled.HasValue, (teachingClass, teacher, offering) => offering.EnrollmentEnabled == input.EnrollmentEnabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), (teachingClass, teacher, offering) => teachingClass.Status == input.Status!.Trim().ToUpper())
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (teachingClass, teacher, offering) =>
                    teachingClass.Code.Contains(input.Keyword!.Trim()) || teachingClass.Name.Contains(input.Keyword!.Trim()) ||
                    offering.Code.Contains(input.Keyword!.Trim()) || offering.Name.Contains(input.Keyword!.Trim()) ||
                    teacher.EmployeeNo.Contains(input.Keyword!.Trim()) || teacher.Name.Contains(input.Keyword!.Trim()))
                .OrderBy((teachingClass, teacher, offering) => teachingClass.Code)
                .Select((teachingClass, teacher, offering) => new SchoolTeachingClassOptionDto
                {
                    Id = teachingClass.Id,
                    SchoolId = teachingClass.SchoolId,
                    TermId = teachingClass.TermId,
                    OfferingId = teachingClass.OfferingId,
                    OfferingCode = offering.Code,
                    OfferingName = offering.Name,
                    EnrollmentEnabled = offering.EnrollmentEnabled,
                    TeacherId = teachingClass.TeacherId,
                    TeacherNo = teacher.EmployeeNo,
                    TeacherName = teacher.Name,
                    Code = teachingClass.Code,
                    Name = teachingClass.Name
                }), input);

    public Task<PageResult<SchoolOptionDto>> GetClassStudentOptionsAsync(Guid teachingClassId, SchoolAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolTeachingClassStudent, SchoolStudent>((enrollment, student) =>
                    new object[] { JoinType.Inner, enrollment.StudentId == student.Id })
                .Where((enrollment, student) => enrollment.TeachingClassId == teachingClassId && enrollment.Status == "ACTIVE")
                .WhereIF(input.Id.HasValue, (enrollment, student) => student.Id == input.Id!.Value)
                .WhereIF(!input.Id.HasValue, (enrollment, student) => student.Enabled)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (enrollment, student) =>
                    student.StudentNo.Contains(input.Keyword!.Trim()) || student.Name.Contains(input.Keyword!.Trim()))
                .OrderBy((enrollment, student) => student.StudentNo)
                .Select((enrollment, student) => new SchoolOptionDto
                {
                    Id = student.Id,
                    Code = student.StudentNo,
                    Name = student.Name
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
            db.Queryable<SchoolSchedule, SchoolTerm, SchoolTeachingClass, SchoolTeacher, SchoolClassroom>(
                    (schedule, term, teachingClass, teacher, classroom) => new object[]
                    {
                        JoinType.Inner, schedule.TermId == term.Id,
                        JoinType.Inner, schedule.TeachingClassId == teachingClass.Id,
                        JoinType.Inner, schedule.TeacherId == teacher.Id,
                        JoinType.Inner, schedule.ClassroomId == classroom.Id
                    })
                .WhereIF(input.SchoolId.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.SchoolId == input.SchoolId.Value)
                .WhereIF(input.TermId.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.TermId == input.TermId.Value)
                .WhereIF(input.TeachingClassId.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(input.TeacherId.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.TeacherId == input.TeacherId.Value)
                .WhereIF(input.ClassroomId.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.ClassroomId == input.ClassroomId.Value)
                .WhereIF(input.DayOfWeek.HasValue, (schedule, term, teachingClass, teacher, classroom) => schedule.DayOfWeek == input.DayOfWeek.Value)
                .OrderBy((schedule, term, teachingClass, teacher, classroom) => schedule.DayOfWeek)
                .OrderBy((schedule, term, teachingClass, teacher, classroom) => schedule.StartSection)
                .Select((schedule, term, teachingClass, teacher, classroom) => new SchoolScheduleDto
                {
                    Id = schedule.Id,
                    SchoolId = schedule.SchoolId,
                    TermId = schedule.TermId,
                    TermName = term.Name,
                    TeachingClassId = schedule.TeachingClassId,
                    TeachingClassCode = teachingClass.Code,
                    TeachingClassName = teachingClass.Name,
                    TeacherId = schedule.TeacherId,
                    TeacherNo = teacher.EmployeeNo,
                    TeacherName = teacher.Name,
                    ClassroomId = schedule.ClassroomId,
                    ClassroomCode = classroom.RoomNo,
                    ClassroomName = classroom.Name,
                    DayOfWeek = schedule.DayOfWeek,
                    StartSection = schedule.StartSection,
                    EndSection = schedule.EndSection,
                    StartWeek = schedule.StartWeek,
                    EndWeek = schedule.EndWeek,
                    CreatedAt = schedule.CreatedAt,
                    UpdatedAt = schedule.UpdatedAt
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
                .InnerJoin<SchoolTeachingClass>((enrollment, teachingClass) => enrollment.TeachingClassId == teachingClass.Id)
                .InnerJoin<SchoolCourseOffering>((enrollment, teachingClass, offering) => teachingClass.OfferingId == offering.Id)
                .InnerJoin<SchoolStudent>((enrollment, teachingClass, offering, student) => enrollment.StudentId == student.Id)
                .WhereIF(input.TeachingClassId.HasValue, (enrollment, teachingClass, offering, student) => enrollment.TeachingClassId == input.TeachingClassId.Value)
                .WhereIF(input.StudentId.HasValue, (enrollment, teachingClass, offering, student) => enrollment.StudentId == input.StudentId.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Status), (enrollment, teachingClass, offering, student) => enrollment.Status == input.Status!.Trim().ToUpper())
                .OrderBy((enrollment, teachingClass, offering, student) => enrollment.EnrolledAt, OrderByType.Desc)
                .Select((enrollment, teachingClass, offering, student) => new SchoolEnrollmentDto
                {
                    Id = enrollment.Id,
                    TeachingClassId = enrollment.TeachingClassId,
                    TeachingClassCode = teachingClass.Code,
                    TeachingClassName = teachingClass.Name,
                    OfferingId = offering.Id,
                    OfferingCode = offering.Code,
                    OfferingName = offering.Name,
                    StudentId = enrollment.StudentId,
                    StudentNo = student.StudentNo,
                    StudentName = student.Name,
                    Status = enrollment.Status,
                    EnrolledAt = enrollment.EnrolledAt,
                    DroppedAt = enrollment.DroppedAt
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
