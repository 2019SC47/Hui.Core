using Hui.Core.AI.Entities;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.AI.Admin;

public sealed class AiAssistantGrantAdminService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<AiAssistantGrantOptionsDto> GetOptionsAsync()
    {
        var roles = await db.Queryable<SRole>().Where(x => x.Enabled).OrderBy(x => x.Name)
            .Select(x => new { x.Id, x.Name }).ToListAsync();
        var orgs = await db.Queryable<SOrg>().Where(x => x.Enabled).OrderBy(x => x.Name)
            .Select(x => new { x.Id, x.Name }).ToListAsync();
        return new(roles.Select(x => new AiAssistantGrantOptionDto(x.Id, x.Name)).ToList(),
            orgs.Select(x => new AiAssistantGrantOptionDto(x.Id, x.Name)).ToList());
    }

    public async Task<List<AiAssistantGrantDto>> GetAsync(Guid assistantId) =>
        (await db.Queryable<AiAssistantGrant>().Where(x => x.AssistantId == assistantId).ToListAsync())
        .Select(x => new AiAssistantGrantDto(x.RoleId, x.OrgId)).ToList();

    public async Task SaveAsync(Guid assistantId, SaveAiAssistantGrantsInput input)
    {
        if (!await db.Queryable<AiAssistant>().AnyAsync(x => x.Id == assistantId))
            throw new UserFriendlyException("Assistant 不存在。");
        var grants = input.Grants.Distinct().ToList();
        if (grants.Count > 200) throw new UserFriendlyException("授权关系最多 200 条。");
        if (grants.Any(x => x.RoleId == Guid.Empty || x.OrgId == Guid.Empty))
            throw new UserFriendlyException("请选择有效的角色和组织。");

        var roleIds = grants.Select(x => x.RoleId).Distinct().ToArray();
        var orgIds = grants.Where(x => x.OrgId.HasValue).Select(x => x.OrgId!.Value).Distinct().ToArray();
        if (await db.Queryable<SRole>().CountAsync(x => roleIds.Contains(x.Id) && x.Enabled) != roleIds.Length ||
            await db.Queryable<SOrg>().CountAsync(x => orgIds.Contains(x.Id) && x.Enabled) != orgIds.Length)
            throw new UserFriendlyException("授权中包含不存在或已停用的角色、组织。");

        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<AiAssistantGrant>().Where(x => x.AssistantId == assistantId).ExecuteCommandAsync();
            if (grants.Count > 0)
            {
                var now = DateTime.UtcNow;
                await db.Insertable(grants.Select(x => new AiAssistantGrant
                {
                    Id = IdGenerator.New(),
                    AssistantId = assistantId,
                    RoleId = x.RoleId,
                    OrgId = x.OrgId,
                    CreatedAt = now
                }).ToList()).ExecuteCommandAsync();
            }
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
