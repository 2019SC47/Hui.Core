using Hui.Core.AI.Entities;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI;

public sealed class AiAssistantAccessService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<IReadOnlyList<AiAssistant>> GetAvailableAsync(Guid userId, Guid? orgId)
    {
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId && x.State == 1))
            return [];

        if (orgId.HasValue)
        {
            var activeOrg = await db.Queryable<SOrg>().AnyAsync(x => x.Id == orgId.Value && x.Enabled);
            var member = await db.Queryable<SUserOrg>().AnyAsync(x => x.UserId == userId && x.OrgId == orgId.Value)
                || await db.Queryable<SEmployee>().AnyAsync(x => x.UserId == userId && x.OrgId == orgId.Value && x.State == 1);
            if (!activeOrg || !member) return [];
        }

        var roleIds = await db.Queryable<SUserRole, SRole>((userRole, role) => userRole.RoleId == role.Id)
            .Where((userRole, role) => userRole.UserId == userId && role.Enabled)
            .Select((userRole, role) => role.Id).ToListAsync();
        if (roleIds.Count == 0) return [];

        var grants = await db.Queryable<AiAssistantGrant>()
            .Where(x => roleIds.Contains(x.RoleId) && (x.OrgId == null || x.OrgId == orgId))
            .Select(x => x.AssistantId).Distinct().ToListAsync();
        if (grants.Count == 0) return [];
        return await db.Queryable<AiAssistant>()
            .Where(x => x.Enabled && x.MaxDataLevel != "RESTRICTED" && grants.Contains(x.Id))
            .OrderBy(x => x.Name).ToListAsync();
    }

    public async Task<AiAssistant?> GetAllowedAsync(Guid userId, Guid? orgId, Guid assistantId) =>
        (await GetAvailableAsync(userId, orgId)).FirstOrDefault(x => x.Id == assistantId);
}
