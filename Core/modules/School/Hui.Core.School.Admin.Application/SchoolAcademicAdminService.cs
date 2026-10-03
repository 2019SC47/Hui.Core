using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolAcademicAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public Task<PageResult<SchoolMajorDto>> GetMajorsAsync(SchoolMajorAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolMajor>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.Code)
                .Select(x => new SchoolMajorDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, DepartmentId = x.DepartmentId, Code = x.Code, Name = x.Name,
                    EducationLevel = x.EducationLevel, DurationYears = x.DurationYears, Enabled = x.Enabled,
                    CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveMajorAsync(SaveSchoolMajorInput input)
    {
        await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId);
        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolMajor>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("专业不存在。");
        if (await db.Queryable<SchoolMajor>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下专业编码已存在。");

        var entity = new SchoolMajor
        {
            Id = id, SchoolId = input.SchoolId, DepartmentId = input.DepartmentId, Code = code,
            Name = Require(input.Name, "专业名称不能为空。"), EducationLevel = NormalizeCode(input.EducationLevel),
            DurationYears = input.DurationYears, Enabled = input.Enabled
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

    public async Task DeleteMajorAsync(Guid id)
    {
        var inUse = await db.Queryable<SchoolClass>().AnyAsync(x => x.MajorId == id) ||
                    await db.Queryable<SchoolStudent>().AnyAsync(x => x.MajorId == id);
        if (inUse) throw new UserFriendlyException("专业已有班级或学生，不能删除，可改为停用。");
        await db.Deleteable<SchoolMajor>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<PageResult<SchoolGradeDto>> GetGradesAsync(SchoolScopedAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolGrade>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.EntryYear, OrderByType.Desc)
                .Select(x => new SchoolGradeDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, Code = x.Code, Name = x.Name, EntryYear = x.EntryYear,
                    GraduationYear = x.GraduationYear, Enabled = x.Enabled, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveGradeAsync(SaveSchoolGradeInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        if (input.GraduationYear.HasValue && input.GraduationYear.Value < input.EntryYear)
            throw new UserFriendlyException("毕业年份不能早于入学年份。");

        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolGrade>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("年级不存在。");
        if (await db.Queryable<SchoolGrade>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下年级编码已存在。");

        var entity = new SchoolGrade
        {
            Id = id, SchoolId = input.SchoolId, Code = code, Name = Require(input.Name, "年级名称不能为空。"),
            EntryYear = input.EntryYear, GraduationYear = input.GraduationYear, Enabled = input.Enabled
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

    public async Task DeleteGradeAsync(Guid id)
    {
        var inUse = await db.Queryable<SchoolClass>().AnyAsync(x => x.GradeId == id) ||
                    await db.Queryable<SchoolStudent>().AnyAsync(x => x.GradeId == id);
        if (inUse) throw new UserFriendlyException("年级已有班级或学生，不能删除，可改为停用。");
        await db.Deleteable<SchoolGrade>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<PageResult<SchoolClassDto>> GetClassesAsync(SchoolClassAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolClass>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
                .WhereIF(input.MajorId.HasValue, x => x.MajorId == input.MajorId.Value)
                .WhereIF(input.GradeId.HasValue, x => x.GradeId == input.GradeId.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.Code)
                .Select(x => new SchoolClassDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, DepartmentId = x.DepartmentId, MajorId = x.MajorId,
                    GradeId = x.GradeId, AdvisorTeacherId = x.AdvisorTeacherId, Code = x.Code, Name = x.Name,
                    Enabled = x.Enabled, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveClassAsync(SaveSchoolClassInput input)
    {
        await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId);
        if (!await db.Queryable<SchoolMajor>().AnyAsync(x => x.Id == input.MajorId && x.SchoolId == input.SchoolId && x.DepartmentId == input.DepartmentId))
            throw new UserFriendlyException("专业不存在或不属于当前院系。");
        if (!await db.Queryable<SchoolGrade>().AnyAsync(x => x.Id == input.GradeId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("年级不存在或不属于当前学校。");
        if (input.AdvisorTeacherId.HasValue && !await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == input.AdvisorTeacherId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("班主任/辅导员教师不存在或不属于当前学校。");

        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolClass>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("行政班不存在。");
        if (await db.Queryable<SchoolClass>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下行政班编码已存在。");

        var entity = new SchoolClass
        {
            Id = id, SchoolId = input.SchoolId, DepartmentId = input.DepartmentId, MajorId = input.MajorId,
            GradeId = input.GradeId, AdvisorTeacherId = input.AdvisorTeacherId, Code = code,
            Name = Require(input.Name, "行政班名称不能为空。"), Enabled = input.Enabled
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
        if (await db.Queryable<SchoolStudent>().AnyAsync(x => x.ClassId == id))
            throw new UserFriendlyException("行政班已有学生，不能删除，可改为停用。");
        await db.Deleteable<SchoolClass>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<PageResult<SchoolTermDto>> GetTermsAsync(SchoolTermAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolTerm>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.IsCurrent.HasValue, x => x.IsCurrent == input.IsCurrent.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.AcademicYear.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.StartDate, OrderByType.Desc)
                .Select(x => new SchoolTermDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, AcademicYear = x.AcademicYear, Semester = x.Semester,
                    Name = x.Name, StartDate = x.StartDate, EndDate = x.EndDate, IsCurrent = x.IsCurrent,
                    Enabled = x.Enabled, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveTermAsync(SaveSchoolTermInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        if (input.EndDate < input.StartDate) throw new UserFriendlyException("学期结束日期不能早于开始日期。");

        var id = input.Id ?? IdGenerator.New();
        var academicYear = Require(input.AcademicYear, "学年不能为空。");
        var exists = input.Id.HasValue && await db.Queryable<SchoolTerm>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("学期不存在。");
        if (await db.Queryable<SchoolTerm>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.AcademicYear == academicYear && x.Semester == input.Semester))
            throw new UserFriendlyException("当前学校下相同学年学期已存在。");

        var entity = new SchoolTerm
        {
            Id = id, SchoolId = input.SchoolId, AcademicYear = academicYear, Semester = input.Semester,
            Name = Require(input.Name, "学期名称不能为空。"), StartDate = input.StartDate, EndDate = input.EndDate,
            IsCurrent = input.IsCurrent, Enabled = input.Enabled
        };

        if (!input.IsCurrent)
        {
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

        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            await db.Updateable<SchoolTerm>()
                .SetColumns(x => new SchoolTerm { IsCurrent = false, UpdatedAt = now })
                .Where(x => x.SchoolId == input.SchoolId && x.Id != id && x.IsCurrent)
                .ExecuteCommandAsync();

            if (!exists)
            {
                entity.CreatedAt = now;
                await db.Insertable(entity).ExecuteCommandAsync();
            }
            else
            {
                entity.UpdatedAt = now;
                await db.Updateable(entity).Where(x => x.Id == id).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
        return id;
    }

    public async Task SetCurrentTermAsync(Guid id)
    {
        var term = await db.Queryable<SchoolTerm>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("学期不存在。");
        if (!term.Enabled) throw new UserFriendlyException("停用学期不能设为当前学期。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SchoolTerm>()
                .SetColumns(x => new SchoolTerm { IsCurrent = false, UpdatedAt = now })
                .Where(x => x.SchoolId == term.SchoolId && x.Id != id && x.IsCurrent)
                .ExecuteCommandAsync();
            await db.Updateable<SchoolTerm>()
                .SetColumns(x => new SchoolTerm { IsCurrent = true, UpdatedAt = now })
                .Where(x => x.Id == id && x.Enabled)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteTermAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            var term = await db.Queryable<SchoolTerm>().InSingleAsync(id);
            if (term == null) { await unitOfWork.CommitAsync(); return; }
            await db.Updateable<SchoolInfo>().SetColumns(x => x.UpdatedAt == DateTime.UtcNow)
                .Where(x => x.Id == term.SchoolId).ExecuteCommandAsync();
            if (await db.Queryable<SchoolAidProgram>().AnyAsync(x => x.TermId == id))
                throw new UserFriendlyException("学期已有资助项目，不能删除，可改为停用。");
            await db.Deleteable<SchoolTerm>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
    }

    public Task<PageResult<SchoolCourseDto>> GetCoursesAsync(SchoolCourseAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolCourse>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.DepartmentId.HasValue, x => x.DepartmentId == input.DepartmentId.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Code.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.Code)
                .Select(x => new SchoolCourseDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, DepartmentId = x.DepartmentId, Code = x.Code, Name = x.Name,
                    Credits = x.Credits, TotalHours = x.TotalHours, CourseType = x.CourseType,
                    AssessmentMethod = x.AssessmentMethod, Enabled = x.Enabled, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveCourseAsync(SaveSchoolCourseInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        if (input.DepartmentId.HasValue) await EnsureDepartmentAsync(input.SchoolId, input.DepartmentId.Value);
        var id = input.Id ?? IdGenerator.New();
        var code = NormalizeCode(input.Code);
        var exists = input.Id.HasValue && await db.Queryable<SchoolCourse>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("课程不存在。");
        if (await db.Queryable<SchoolCourse>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下课程编码已存在。");

        var entity = new SchoolCourse
        {
            Id = id, SchoolId = input.SchoolId, DepartmentId = input.DepartmentId, Code = code,
            Name = Require(input.Name, "课程名称不能为空。"), Credits = input.Credits, TotalHours = input.TotalHours,
            CourseType = NormalizeCode(input.CourseType), AssessmentMethod = NormalizeCode(input.AssessmentMethod), Enabled = input.Enabled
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

    public Task DeleteCourseAsync(Guid id) => db.Deleteable<SchoolCourse>().Where(x => x.Id == id).ExecuteCommandAsync();

    public Task<PageResult<SchoolClassroomDto>> GetClassroomsAsync(SchoolClassroomAdminQuery input) =>
        PageAsync(
            db.Queryable<SchoolClassroom>()
                .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
                .WhereIF(input.CampusId.HasValue, x => x.CampusId == input.CampusId.Value)
                .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
                .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.BuildingName.Contains(input.Keyword!.Trim()) || x.RoomNo.Contains(input.Keyword!.Trim()) || x.Name.Contains(input.Keyword!.Trim()))
                .OrderBy(x => x.BuildingName)
                .OrderBy(x => x.RoomNo)
                .Select(x => new SchoolClassroomDto
                {
                    Id = x.Id, SchoolId = x.SchoolId, CampusId = x.CampusId, BuildingName = x.BuildingName,
                    RoomNo = x.RoomNo, Name = x.Name, Capacity = x.Capacity, ClassroomType = x.ClassroomType,
                    Enabled = x.Enabled, CreatedAt = x.CreatedAt, UpdatedAt = x.UpdatedAt
                }), input);

    public async Task<Guid> SaveClassroomAsync(SaveSchoolClassroomInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        if (!await db.Queryable<SchoolCampus>().AnyAsync(x => x.Id == input.CampusId && x.SchoolId == input.SchoolId))
            throw new UserFriendlyException("校区不存在或不属于当前学校。");
        var id = input.Id ?? IdGenerator.New();
        var building = Require(input.BuildingName, "教学楼不能为空。");
        var roomNo = Require(input.RoomNo, "教室号不能为空。");
        var exists = input.Id.HasValue && await db.Queryable<SchoolClassroom>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("教室不存在。");
        if (await db.Queryable<SchoolClassroom>().AnyAsync(x => x.Id != id && x.CampusId == input.CampusId && x.BuildingName == building && x.RoomNo == roomNo))
            throw new UserFriendlyException("当前校区教学楼下已存在相同教室号。");

        var entity = new SchoolClassroom
        {
            Id = id, SchoolId = input.SchoolId, CampusId = input.CampusId, BuildingName = building, RoomNo = roomNo,
            Name = Require(input.Name, "教室名称不能为空。"), Capacity = input.Capacity,
            ClassroomType = Optional(input.ClassroomType), Enabled = input.Enabled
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

    public Task DeleteClassroomAsync(Guid id) => db.Deleteable<SchoolClassroom>().Where(x => x.Id == id).ExecuteCommandAsync();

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

    private async Task EnsureDepartmentAsync(Guid schoolId, Guid departmentId)
    {
        if (!await db.Queryable<SchoolDepartment>().AnyAsync(x => x.Id == departmentId && x.SchoolId == schoolId))
            throw new UserFriendlyException("学院/系部不存在或不属于当前学校。");
    }

    private static string NormalizeCode(string value) => Require(value, "编码不能为空。").ToUpperInvariant();
    private static string Require(string value, string message) => string.IsNullOrWhiteSpace(value) ? throw new UserFriendlyException(message) : value.Trim();
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
