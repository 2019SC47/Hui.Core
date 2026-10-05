using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.School.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.School.Admin;

public sealed class SchoolOrgAdminService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<SchoolDto>> GetSchoolsAsync(SchoolAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<SchoolInfo>()
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Code.Contains(keyword!) || x.Name.Contains(keyword!) || x.ShortName!.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.Code)
            .Select(x => new SchoolDto
            {
                Id = x.Id,
                Code = x.Code,
                Name = x.Name,
                ShortName = x.ShortName,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolOptionDto>> GetSchoolOptionsAsync(SchoolAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolInfo>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Code.Contains(keyword!) || x.Name.Contains(keyword!) || x.ShortName!.Contains(keyword!))
            .OrderBy(x => x.Code)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolOptionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolOptionDto>> GetCampusOptionsAsync(SchoolScopedAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolCampus>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId!.Value)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Code)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolOptionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<SchoolOptionDto>> GetDepartmentOptionsAsync(SchoolDepartmentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var departmentType = input.DepartmentType?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var items = await db.Queryable<SchoolDepartment>()
            .WhereIF(input.Id.HasValue, x => x.Id == input.Id!.Value)
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId!.Value)
            .WhereIF(input.ParentId.HasValue, x => x.ParentId == input.ParentId!.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(departmentType), x => x.DepartmentType == departmentType)
            .WhereIF(!input.Id.HasValue, x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Code)
            .Select(x => new SchoolOptionDto { Id = x.Id, Code = x.Code, Name = x.Name })
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolOptionDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveSchoolAsync(SaveSchoolInput input)
    {
        var code = NormalizeCode(input.Code);
        var name = Require(input.Name, "学校名称不能为空。");
        var id = input.Id ?? IdGenerator.New();
        var exists = input.Id.HasValue && await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("学校不存在。");
        if (await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id != id && x.Code == code))
            throw new UserFriendlyException("学校编码已存在。");

        var now = DateTime.UtcNow;
        if (!exists)
        {
            await db.Insertable(new SchoolInfo
            {
                Id = id,
                Code = code,
                Name = name,
                ShortName = Optional(input.ShortName),
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<SchoolInfo>()
                .SetColumns(x => new SchoolInfo
                {
                    Code = code,
                    Name = name,
                    ShortName = Optional(input.ShortName),
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        }

        return id;
    }

    public async Task DeleteSchoolAsync(Guid id)
    {
        if (!await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == id)) return;

        var hasBusinessData =
            await db.Queryable<SchoolCampus>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolDepartment>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolMajor>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolGrade>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolClass>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolTeacher>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolStudent>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolTerm>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolCourse>().AnyAsync(x => x.SchoolId == id) ||
            await db.Queryable<SchoolClassroom>().AnyAsync(x => x.SchoolId == id);
        if (hasBusinessData) throw new UserFriendlyException("学校已有下级业务数据，不能删除，可改为停用。");

        await db.Deleteable<SchoolInfo>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolCampusDto>> GetCampusesAsync(SchoolScopedAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<SchoolCampus>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.SchoolId)
            .OrderBy(x => x.Code)
            .Select(x => new SchoolCampusDto
            {
                Id = x.Id,
                SchoolId = x.SchoolId,
                Code = x.Code,
                Name = x.Name,
                Address = x.Address,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolCampusDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveCampusAsync(SaveSchoolCampusInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        var code = NormalizeCode(input.Code);
        var name = Require(input.Name, "校区名称不能为空。");
        var id = input.Id ?? IdGenerator.New();
        var exists = input.Id.HasValue && await db.Queryable<SchoolCampus>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("校区不存在。");
        if (await db.Queryable<SchoolCampus>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下已存在相同校区编码。");

        var now = DateTime.UtcNow;
        if (!exists)
        {
            await db.Insertable(new SchoolCampus
            {
                Id = id,
                SchoolId = input.SchoolId,
                Code = code,
                Name = name,
                Address = Optional(input.Address),
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<SchoolCampus>()
                .SetColumns(x => new SchoolCampus
                {
                    SchoolId = input.SchoolId,
                    Code = code,
                    Name = name,
                    Address = Optional(input.Address),
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        }

        return id;
    }

    public async Task DeleteCampusAsync(Guid id)
    {
        if (await db.Queryable<SchoolClassroom>().AnyAsync(x => x.CampusId == id))
            throw new UserFriendlyException("校区已有教室，不能删除，可改为停用。");
        await db.Deleteable<SchoolCampus>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<PageResult<SchoolDepartmentDto>> GetDepartmentsAsync(SchoolDepartmentAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var departmentType = input.DepartmentType?.Trim().ToUpperInvariant();
        var query = db.Queryable<SchoolDepartment>()
            .WhereIF(input.SchoolId.HasValue, x => x.SchoolId == input.SchoolId.Value)
            .WhereIF(input.ParentId.HasValue, x => x.ParentId == input.ParentId.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(departmentType), x => x.DepartmentType == departmentType)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x => x.Code.Contains(keyword!) || x.Name.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.Code)
            .Select(x => new SchoolDepartmentDto
            {
                Id = x.Id,
                SchoolId = x.SchoolId,
                ParentId = x.ParentId,
                Code = x.Code,
                Name = x.Name,
                DepartmentType = x.DepartmentType,
                Sort = x.Sort,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<SchoolDepartmentDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveDepartmentAsync(SaveSchoolDepartmentInput input)
    {
        await EnsureSchoolAsync(input.SchoolId);
        var code = NormalizeCode(input.Code);
        var name = Require(input.Name, "学院/系部名称不能为空。");
        var departmentType = NormalizeCode(input.DepartmentType);
        var id = input.Id ?? IdGenerator.New();
        var exists = input.Id.HasValue && await db.Queryable<SchoolDepartment>().AnyAsync(x => x.Id == id);
        if (input.Id.HasValue && !exists) throw new UserFriendlyException("学院/系部不存在。");
        if (await db.Queryable<SchoolDepartment>().AnyAsync(x => x.Id != id && x.SchoolId == input.SchoolId && x.Code == code))
            throw new UserFriendlyException("当前学校下已存在相同学院/系部编码。");

        if (input.ParentId.HasValue)
        {
            var parentExists = await db.Queryable<SchoolDepartment>()
                .AnyAsync(x => x.Id == input.ParentId.Value && x.SchoolId == input.SchoolId);
            if (!parentExists) throw new UserFriendlyException("上级学院/系部不存在或不属于当前学校。");

            if (input.Id.HasValue)
            {
                var rows = await db.Queryable<SchoolDepartment>()
                    .Where(x => x.SchoolId == input.SchoolId)
                    .Select(x => new SchoolDepartment { Id = x.Id, ParentId = x.ParentId })
                    .ToListAsync();
                var parentMap = rows.ToDictionary(x => x.Id, x => x.ParentId);
                Guid? current = input.ParentId;
                while (current.HasValue)
                {
                    if (current.Value == id) throw new UserFriendlyException("学院/系部上级不能形成循环。");
                    current = parentMap.GetValueOrDefault(current.Value);
                }
            }
        }

        var now = DateTime.UtcNow;
        if (!exists)
        {
            await db.Insertable(new SchoolDepartment
            {
                Id = id,
                SchoolId = input.SchoolId,
                ParentId = input.ParentId,
                Code = code,
                Name = name,
                DepartmentType = departmentType,
                Sort = input.Sort,
                Enabled = input.Enabled,
                CreatedAt = now
            }).ExecuteCommandAsync();
        }
        else
        {
            await db.Updateable<SchoolDepartment>()
                .SetColumns(x => new SchoolDepartment
                {
                    SchoolId = input.SchoolId,
                    ParentId = input.ParentId,
                    Code = code,
                    Name = name,
                    DepartmentType = departmentType,
                    Sort = input.Sort,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
        }

        return id;
    }

    public async Task DeleteDepartmentAsync(Guid id)
    {
        var inUse =
            await db.Queryable<SchoolDepartment>().AnyAsync(x => x.ParentId == id) ||
            await db.Queryable<SchoolMajor>().AnyAsync(x => x.DepartmentId == id) ||
            await db.Queryable<SchoolClass>().AnyAsync(x => x.DepartmentId == id) ||
            await db.Queryable<SchoolTeacher>().AnyAsync(x => x.DepartmentId == id) ||
            await db.Queryable<SchoolStudent>().AnyAsync(x => x.DepartmentId == id) ||
            await db.Queryable<SchoolCourse>().AnyAsync(x => x.DepartmentId == id);
        if (inUse) throw new UserFriendlyException("学院/系部已有下级或业务数据，不能删除，可改为停用。");
        await db.Deleteable<SchoolDepartment>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private async Task EnsureSchoolAsync(Guid schoolId)
    {
        if (!await db.Queryable<SchoolInfo>().AnyAsync(x => x.Id == schoolId))
            throw new UserFriendlyException("学校不存在。");
    }

    private static string NormalizeCode(string value) => Require(value, "编码不能为空。").ToUpperInvariant();

    private static string Require(string value, string message)
    {
        if (string.IsNullOrWhiteSpace(value)) throw new UserFriendlyException(message);
        return value.Trim();
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
