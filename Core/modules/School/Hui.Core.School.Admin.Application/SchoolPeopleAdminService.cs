using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolPeopleAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<SchoolOptionDto>> GetTeacherOptionsAsync(SchoolTeacherAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolTeacher>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId!.Value)
            .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.EmployeeNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.EmployeeNo)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.EmployeeNo, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolOptionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolTeacherDto>> GetTeachersAsync(SchoolTeacherAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        var query = db.Queryable<SchoolTeacher>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.EmployeeNo.Contains(keyword!) || x.Name.Contains(keyword!) || x.Phone!.Contains(keyword!))
            .OrderBy(x => x.EmployeeNo)
            .Select(x => new SchoolTeacherDto
            {
                Id = x.Id,
                SchoolId = x.SchoolId,
                DepartmentId = x.DepartmentId,
                EmployeeNo = x.EmployeeNo,
                Name = x.Name,
                Gender = x.Gender,
                Title = x.Title,
                Phone = x.Phone,
                Email = x.Email,
                Status = x.Status,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0)
        {
            var departmentIds = items.Select(x => x.DepartmentId).Distinct().ToList();
            var departments = await db.Queryable<SchoolDepartment>().Where(x => departmentIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name }).ToListAsync();
            var departmentMap = departments.ToDictionary(x => x.Id);
            foreach (var item in items)
                if (departmentMap.TryGetValue(item.DepartmentId, out var department)) item.DepartmentName = department.Name;
        }
        return new PageResult<SchoolTeacherDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveTeacherAsync(SaveSchoolTeacherInput input)
    {
        await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId);
        var id = input.Id ?? IdGenerator.New();
        var employeeNo = NormalizeCode(input.EmployeeNo);
        var exists = input.Id.HasValue && await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("教师不存在。");
        if (await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.EmployeeNo == employeeNo))
            throw new UserFriendlyException("当前学校下教师工号已存在。");

        var entity = new SchoolTeacher
        {
            Id = id,
            SchoolId = input.SchoolId,
            DepartmentId = input.DepartmentId,
            EmployeeNo = employeeNo,
            Name = Require(input.Name, "教师姓名不能为空。"),
            Gender = Optional(input.Gender),
            Title = Optional(input.Title),
            Phone = Optional(input.Phone),
            Email = Optional(input.Email),
            Status = NormalizeCode(input.Status),
            Enabled = input.Enabled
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

    public async Task DeleteTeacherAsync(Guid id)
    {
        var inUse = await db.Queryable<SchoolClass>().AnyAsync(x => x.AdvisorTeacherId == id) ||
                    await db.Queryable<SchoolTeachingClass>().AnyAsync(x => x.TeacherId == id) ||
                    await db.Queryable<SchoolClassSession>().AnyAsync(x => x.TeacherId == id) ||
                    await db.Queryable<SchoolExam>().AnyAsync(x => x.InvigilatorTeacherId == id) ||
                    await db.Queryable<SchoolGradeChangeLog>().AnyAsync(x => x.ChangedByTeacherId == id) ||
                    await db.Queryable<SchoolLeaveApproval>().AnyAsync(x => x.ReviewerTeacherId == id) ||
                    await db.Queryable<SchoolAccountBinding>().AnyAsync(x => x.SubjectType == "TEACHER" && x.SubjectId == id);
        if (inUse)
            throw new UserFriendlyException("教师已有班级、教学、成绩更正、审批或账号绑定记录，不能删除，可改为停用。");
        await db.Deleteable<SchoolTeacher>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolStudentDto>> GetStudentsAsync(SchoolStudentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var status = input.Status?.Trim().ToUpperInvariant();
        var query = db.Queryable<SchoolStudent>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
            .WhereIF(input.MajorId.HasValue, x => x.MajorId == input.MajorId.Value)
            .WhereIF(input.GradeId.HasValue, x => x.GradeId == input.GradeId.Value)
            .WhereIF(input.ClassId.HasValue, x => x.ClassId == input.ClassId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(status), x => x.Status == status)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.StudentNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.StudentNo)
            .Select(x => new SchoolStudentDto
            {
                Id = x.Id,
                SchoolId = x.SchoolId,
                DepartmentId = x.DepartmentId,
                MajorId = x.MajorId,
                GradeId = x.GradeId,
                ClassId = x.ClassId,
                StudentNo = x.StudentNo,
                Name = x.Name,
                Gender = x.Gender,
                EnrollmentYear = x.EnrollmentYear,
                EnrollmentDate = x.EnrollmentDate,
                GraduationDate = x.GraduationDate,
                Status = x.Status,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0)
        {
            var departmentIds = items.Select(x => x.DepartmentId).Distinct().ToList();
            var majorIds = items.Select(x => x.MajorId).Distinct().ToList();
            var gradeIds = items.Select(x => x.GradeId).Distinct().ToList();
            var classIds = items.Select(x => x.ClassId).Distinct().ToList();
            var departments = await db.Queryable<SchoolDepartment>().Where(x => departmentIds.Contains(x.Id)).ToListAsync();
            var majors = await db.Queryable<SchoolMajor>().Where(x => majorIds.Contains(x.Id)).ToListAsync();
            var grades = await db.Queryable<SchoolGrade>().Where(x => gradeIds.Contains(x.Id)).ToListAsync();
            var classes = await db.Queryable<SchoolClass>().Where(x => classIds.Contains(x.Id)).ToListAsync();
            var departmentMap = departments.ToDictionary(x => x.Id);
            var majorMap = majors.ToDictionary(x => x.Id);
            var gradeMap = grades.ToDictionary(x => x.Id);
            var classMap = classes.ToDictionary(x => x.Id);
            foreach (var item in items)
            {
                if (departmentMap.TryGetValue(item.DepartmentId, out var department)) item.DepartmentName = department.Name;
                if (majorMap.TryGetValue(item.MajorId, out var major)) item.MajorName = major.Name;
                if (gradeMap.TryGetValue(item.GradeId, out var grade)) item.GradeName = grade.Name;
                if (classMap.TryGetValue(item.ClassId, out var schoolClass)) item.ClassName = schoolClass.Name;
            }
        }
        return new PageResult<SchoolStudentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolOptionDto>> GetStudentOptionsAsync(SchoolStudentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolStudent>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId!.Value)
            .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId!.Value)
            .WhereIF(input.MajorId.HasValue, x => x.MajorId == input.MajorId!.Value)
            .WhereIF(input.GradeId.HasValue, x => x.GradeId == input.GradeId!.Value)
            .WhereIF(input.ClassId.HasValue, x => x.ClassId == input.ClassId!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.StudentNo.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.StudentNo)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.StudentNo, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolOptionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveStudentAsync(SaveSchoolStudentInput input)
    {
        await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId);
        var validMajor = await db.Queryable<SchoolMajor>()
            .AnyAsync(x => x.Id == input.MajorId && x.SchoolId == input.SchoolId && x.DepartmentId == input.DepartmentId);
        if (!validMajor) throw new UserFriendlyException("专业不存在或不属于当前院系。");

        var validGrade = await db.Queryable<SchoolGrade>()
            .AnyAsync(x => x.Id == input.GradeId && x.SchoolId == input.SchoolId);
        if (!validGrade) throw new UserFriendlyException("年级不存在或不属于当前学校。");

        var validClass = await db.Queryable<SchoolClass>()
            .AnyAsync(x => x.Id == input.ClassId && x.SchoolId == input.SchoolId && x.DepartmentId == input.DepartmentId &&
                           x.MajorId == input.MajorId && x.GradeId == input.GradeId);
        if (!validClass) throw new UserFriendlyException("行政班与当前院系、专业或年级不匹配。");

        if (input.GraduationDate.HasValue && input.EnrollmentDate.HasValue && input.GraduationDate.Value < input.EnrollmentDate.Value)
            throw new UserFriendlyException("毕业日期不能早于入学日期。");

        var id = input.Id ?? IdGenerator.New();
        var studentNo = NormalizeCode(input.StudentNo);
        var current = input.Id.HasValue ? await db.Queryable<SchoolStudent>().Where(x => x.Id == id).FirstAsync() : null;
        var exists = current != null;
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("学生不存在。");
        if (current != null && (current.SchoolId != input.SchoolId || current.Status != NormalizeCode(input.Status) ||
            current.ClassId != input.ClassId || current.DepartmentId != input.DepartmentId ||
            current.MajorId != input.MajorId || current.GradeId != input.GradeId))
            throw new UserFriendlyException("学校归属不能修改，学籍状态和行政班变更请使用学籍异动接口。");
        if (current == null && NormalizeCode(input.Status) != "ACTIVE")
            throw new UserFriendlyException("新建学生的学籍状态必须为ACTIVE。");
        if (await db.Queryable<SchoolStudent>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.StudentNo == studentNo))
            throw new UserFriendlyException("当前学校下学号已存在。");

        var entity = new SchoolStudent
        {
            Id = id,
            SchoolId = input.SchoolId,
            DepartmentId = input.DepartmentId,
            MajorId = input.MajorId,
            GradeId = input.GradeId,
            ClassId = input.ClassId,
            StudentNo = studentNo,
            Name = Require(input.Name, "学生姓名不能为空。"),
            Gender = Optional(input.Gender),
            EnrollmentYear = input.EnrollmentYear,
            EnrollmentDate = input.EnrollmentDate,
            GraduationDate = input.GraduationDate,
            Status = NormalizeCode(input.Status),
            Enabled = input.Enabled
        };

        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            entity.UpdatedAt = DateTime.UtcNow;
            var changed = await db.Updateable(entity)
                .UpdateColumns(x => new { x.StudentNo, x.Name, x.Gender, x.EnrollmentYear, x.EnrollmentDate,
                    x.GraduationDate, x.Enabled, x.UpdatedAt })
                .Where(x => x.Id == id && x.AcademicRevision == current!.AcademicRevision).ExecuteCommandAsync();
            if (changed == 0) throw new UserFriendlyException("学籍已变化，请刷新学生档案后重试。");
        }
        return id;
    }

    public async Task DeleteStudentAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            // 与奖惩录入锁同一学生行，保证依赖检查与删除不会被新记录穿插。
            var changed = await db.Updateable<SchoolStudent>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
                .Where(x => x.Id == id).ExecuteCommandAsync();
            if (changed == 0) { await unitOfWork.CommitAsync(); return; }
            var inUse = await db.Queryable<SchoolAwardDiscipline>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolAcademicChange>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolAidApplication>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolTeachingClassStudent>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolAttendanceRecord>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolLeaveRequest>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolExamScore>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolCourseGrade>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolDormitoryAssignment>().AnyAsync(x => x.StudentId == id) ||
                        await db.Queryable<SchoolAccountBinding>().AnyAsync(x => x.SubjectType == "STUDENT" && x.SubjectId == id);
            if (inUse)
                throw new UserFriendlyException("学生已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录，不能删除，可改为停用。");
            await db.Deleteable<SchoolStudent>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    private async Task EnsureDepartmentAsync(Guid schoolId, Guid departmentId)
    {
        var exists = await db.Queryable<SchoolDepartment>()
            .AnyAsync(x => x.Id == departmentId && x.SchoolId == schoolId);
        if (!exists) throw new UserFriendlyException("学院/系部不存在或不属于当前学校。");
    }

    private static string NormalizeCode(string value) => Require(value, "编码不能为空。").ToUpperInvariant();
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
