using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Departments;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Employees;

public sealed class EmployeeService(ISqlSugarClient db, DepartmentService departmentService) : ITransientDependency
{
    public async Task<PageResult<EmployeeDto>> GetListAsync(EmployeeQuery input)
    {
        var query = db.Queryable<SEmployee>()
            .WhereIF(input.OrgId.HasValue, x => x.OrgId == input.OrgId)
            .WhereIF(input.DeptId.HasValue, x => x.DeptId == input.DeptId)
            .WhereIF(input.State.HasValue, x => x.State == input.State)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.Name.Contains(input.Keyword!) || x.EmployeeNo.Contains(input.Keyword!));

        RefAsync<int> total = 0;
        var rows = await query.OrderBy(x => x.EmployeeNo).ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (rows.Count == 0) return new PageResult<EmployeeDto>([], total.Value, input.PageIndex, input.PageSize);

        var userIds = rows.Select(x => x.UserId).Distinct().ToList();
        var orgIds = rows.Select(x => x.OrgId).Distinct().ToList();
        var deptIds = rows.SelectMany(x => new[] { x.TopDeptId, x.DeptId }).Distinct().ToList();
        var users = await db.Queryable<SUser>().Where(x => userIds.Contains(x.Id)).ToListAsync();
        var orgs = await db.Queryable<SOrg>().Where(x => orgIds.Contains(x.Id)).ToListAsync();
        var depts = await db.Queryable<SDepartment>().Where(x => deptIds.Contains(x.Id)).ToListAsync();
        var userMap = users.ToDictionary(x => x.Id);
        var orgMap = orgs.ToDictionary(x => x.Id);
        var deptMap = depts.ToDictionary(x => x.Id);

        var items = rows.Select(x => new EmployeeDto
        {
            Id = x.Id,
            UserId = x.UserId,
            Account = userMap.GetValueOrDefault(x.UserId)?.Account,
            OrgId = x.OrgId,
            OrgName = orgMap.GetValueOrDefault(x.OrgId)?.Name,
            TopDeptId = x.TopDeptId,
            TopDeptName = deptMap.GetValueOrDefault(x.TopDeptId)?.Name,
            DeptId = x.DeptId,
            DeptName = deptMap.GetValueOrDefault(x.DeptId)?.Name,
            EmployeeNo = x.EmployeeNo,
            Name = x.Name,
            JobTitle = x.JobTitle,
            Mobile = x.Mobile,
            Email = x.Email,
            State = x.State,
            JoinedAt = x.JoinedAt,
            LeftAt = x.LeftAt
        }).ToList();
        return new PageResult<EmployeeDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(SaveEmployeeInput input)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == input.UserId && x.State == 1))
            throw new UserFriendlyException("用户不存在或已禁用。");
        if (!await db.Queryable<SOrg>().AnyAsync(x => x.Id == input.OrgId && x.Enabled))
            throw new UserFriendlyException("组织不存在或已禁用。");

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<SEmployee>().AnyAsync(x => x.Id != id && x.OrgId == input.OrgId && x.EmployeeNo == input.EmployeeNo))
            throw new UserFriendlyException("当前组织下员工工号已存在。");
        if (await db.Queryable<SEmployee>().AnyAsync(x => x.Id != id && x.OrgId == input.OrgId && x.UserId == input.UserId))
            throw new UserFriendlyException("该用户在当前组织下已存在员工身份。");

        var topDeptId = await departmentService.GetTopDepartmentIdAsync(input.OrgId, input.DeptId);
        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SEmployee>().Where(x => x.Id == id).FirstAsync();
        if (entity == null) entity = new SEmployee { Id = id, CreatedAt = now };

        entity.UserId = input.UserId;
        entity.OrgId = input.OrgId;
        entity.TopDeptId = topDeptId;
        entity.DeptId = input.DeptId;
        entity.EmployeeNo = input.EmployeeNo.Trim();
        entity.Name = input.Name.Trim();
        entity.JobTitle = input.JobTitle;
        entity.Mobile = input.Mobile;
        entity.Email = input.Email;
        entity.State = input.State;
        entity.JoinedAt = input.JoinedAt;
        entity.LeftAt = input.LeftAt;
        entity.UpdatedAt = input.Id.HasValue ? now : null;

        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync();
        else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public Task DeleteAsync(Guid id) => db.Deleteable<SEmployee>().Where(x => x.Id == id).ExecuteCommandAsync();
}
