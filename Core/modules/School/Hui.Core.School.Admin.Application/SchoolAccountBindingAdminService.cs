using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolAccountBindingAdminService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<SchoolAccountBindingDto>> GetListAsync(SchoolAccountBindingQuery input)
    {
        var type = NormalizeOptionalType(input.SubjectType);
        var query = db.Queryable<SchoolAccountBinding>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId.Value)
            .WhereIF(type != null, x => x.SubjectType == type)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SchoolAccountBindingDto
            {
                Id = x.Id,
                SchoolId = x.SchoolId,
                UserId = x.UserId,
                SubjectType = x.SubjectType,
                SubjectId = x.SubjectId,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);

        var teacherIds = items.Where(x => x.SubjectType == "TEACHER").Select(x => x.SubjectId).Distinct().ToList();
        var studentIds = items.Where(x => x.SubjectType == "STUDENT").Select(x => x.SubjectId).Distinct().ToList();
        List<SchoolOptionDto> teachers = teacherIds.Count == 0
            ? []
            : await db.Queryable<SchoolTeacher>()
                .Where(x => teacherIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.EmployeeNo, Name = x.Name })
                .ToListAsync();
        List<SchoolOptionDto> students = studentIds.Count == 0
            ? []
            : await db.Queryable<SchoolStudent>()
                .Where(x => studentIds.Contains(x.Id))
                .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.StudentNo, Name = x.Name })
                .ToListAsync();
        var teacherMap = teachers.ToDictionary(x => x.Id);
        var studentMap = students.ToDictionary(x => x.Id);

        foreach (var item in items)
        {
            if (item.SubjectType == "TEACHER" && teacherMap.TryGetValue(item.SubjectId, out var teacher))
            {
                item.SubjectCode = teacher.Code;
                item.SubjectName = teacher.Name;
            }
            else if (item.SubjectType == "STUDENT" && studentMap.TryGetValue(item.SubjectId, out var student))
            {
                item.SubjectCode = student.Code;
                item.SubjectName = student.Name;
            }
        }
        return new PageResult<SchoolAccountBindingDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(SaveSchoolAccountBindingInput input)
    {
        var type = NormalizeType(input.SubjectType);
        await EnsureSubjectAsync(input.SchoolId, type, input.SubjectId);

        var id = input.Id ?? IdGenerator.New();
        var exists = input.Id.HasValue && await db.Queryable<SchoolAccountBinding>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("账号绑定记录不存在。");

        if (await db.Queryable<SchoolAccountBinding>().AnyAsync(x =>
                x.Id != id && x.SchoolId == input.SchoolId && x.UserId == input.UserId && x.SubjectType == type))
            throw new UserFriendlyException("当前账号在该学校已绑定同类型身份。");

        if (await db.Queryable<SchoolAccountBinding>().AnyAsync(x =>
                x.Id != id && x.SubjectType == type && x.SubjectId == input.SubjectId))
            throw new UserFriendlyException("当前教师/学生已经绑定其他平台账号。");

        var entity = new SchoolAccountBinding
        {
            Id = id,
            SchoolId = input.SchoolId,
            UserId = input.UserId,
            SubjectType = type,
            SubjectId = input.SubjectId,
            Enabled = input.Enabled
        };

        if (!exists)
        {
            entity.CreatedAt = DateTime.UtcNow;
            await db.Insertable(entity).ExecuteCommandAsync();
        }
        else
        {
            var now = DateTime.UtcNow;
            await db.Updateable<SchoolAccountBinding>()
                .SetColumns(x => new SchoolAccountBinding
                {
                    SchoolId = input.SchoolId,
                    UserId = input.UserId,
                    SubjectType = type,
                    SubjectId = input.SubjectId,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        }
        return id;
    }

    public Task DeleteAsync(Guid id) => db.Deleteable<SchoolAccountBinding>().Where(x => x.Id == id).ExecuteCommandAsync();

    private async Task EnsureSubjectAsync(Guid schoolId, string type, Guid subjectId)
    {
        var exists = type == "TEACHER"
            ? await db.Queryable<SchoolTeacher>().AnyAsync(x => x.Id == subjectId && x.SchoolId == schoolId)
            : await db.Queryable<SchoolStudent>().AnyAsync(x => x.Id == subjectId && x.SchoolId == schoolId);
        if (!exists) throw new UserFriendlyException(type == "TEACHER" ? "教师不存在或不属于当前学校。" : "学生不存在或不属于当前学校。");
    }

    private static string NormalizeType(string value)
    {
        var type = value?.Trim().ToUpperInvariant();
        if (type is not ("TEACHER" or "STUDENT")) throw new UserFriendlyException("身份类型仅支持 TEACHER / STUDENT。");
        return type;
    }

    private static string? NormalizeOptionalType(string? value) => string.IsNullOrWhiteSpace(value) ? null : NormalizeType(value);
}

