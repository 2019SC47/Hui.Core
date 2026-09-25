using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.ApiActions;

public sealed class ApiActionService(ISqlSugarClient db) : ITransientDependency
{
    public Task<List<ApiActionDto>> GetListAsync() => db.Queryable<SApiAction>()
        .OrderBy(x => x.Controller)
        .OrderBy(x => x.Url)
        .Select(x => new ApiActionDto
        {
            Id = x.Id, Name = x.Name, Controller = x.Controller, Action = x.Action,
            HttpMethod = x.HttpMethod, Url = x.Url, AuthType = x.AuthType,
            RoleCode = x.RoleCode, PermissionCode = x.PermissionCode, Enabled = x.Enabled
        }).ToListAsync();

    public async Task SaveAsync(SaveApiActionInput input)
    {
        var exists = await db.Queryable<SApiAction>().AnyAsync(x => x.Id == input.Id);
        if (!exists)
        {
            throw new UserFriendlyException("接口动作不存在，请重新同步接口。");
        }

        await db.Updateable<SApiAction>()
            .SetColumns(x => new SApiAction
            {
                Name = string.IsNullOrWhiteSpace(input.Name) ? x.Name : input.Name.Trim(),
                PermissionCode = input.PermissionCode,
                Enabled = input.Enabled,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == input.Id)
            .ExecuteCommandAsync();
    }
}

