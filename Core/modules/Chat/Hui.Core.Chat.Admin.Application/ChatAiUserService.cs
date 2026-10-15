using Hui.Core.AI;
using Hui.Core.Chat.Entities;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Microsoft.Extensions.Options;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Chat.Admin;

public sealed class ChatAiUserService(ISqlSugarClient db, IUnitOfWork unitOfWork, UserPermissionService permissions,
    IOptions<ChatAiOptions> options, IAiPersonaChatService models) : ITransientDependency
{
    public const string PermissionCode = "system.user.ai.configure";

    public async Task<ChatAiUserDto> GetAsync(Guid userId, Guid operatorId)
    {
        await AuthorizeAsync(operatorId);
        if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId)) throw new UserFriendlyException("账号不存在。");
        var profile = await db.Queryable<ChatAiUserProfile>().Where(x => x.UserId == userId).FirstAsync();
        return new(userId, profile?.Enabled ?? false, profile?.Persona ?? "你是一位友好、严谨的 AI 助手。使用中文回答，无法确定时说明不确定。",
            profile?.ModelCode ?? "general.fast", profile?.Revision ?? 0, options.Value.Enabled);
    }

    public async Task<IReadOnlyList<AiModelStateDto>> GetModelsAsync(Guid operatorId)
    {
        await AuthorizeAsync(operatorId);
        return (await models.GetModelStatesAsync()).Where(x => !x.IsExternal).ToList();
    }

    public async Task<ChatAiUserDto> SaveAsync(Guid userId, SetChatAiUserInput input, Guid operatorId)
    {
        await AuthorizeAsync(operatorId);
        if (string.IsNullOrWhiteSpace(input.Persona) || input.Persona.Length > 1000)
            throw new UserFriendlyException("请填写有效人设。");
        var availableModels = await models.GetModelStatesAsync();
        if (!availableModels.Any(x => x.Code == input.ModelCode && x.Enabled && !x.IsExternal))
            throw new UserFriendlyException("请选择治理平台中已启用的本地模型路由。");

        await unitOfWork.BeginAsync();
        try
        {
            if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId && x.State == 1))
                throw new UserFriendlyException("只能配置有效账号。");
            var profile = await db.Queryable<ChatAiUserProfile>().Where(x => x.UserId == userId).FirstAsync();
            if ((profile?.Revision ?? 0) != input.Revision) throw new UserFriendlyException("配置已被更新，请重新打开后修改。");
            var updated = new ChatAiUserProfile { UserId = userId, Enabled = input.Enabled, Persona = input.Persona.Trim(),
                ModelCode = input.ModelCode, Revision = input.Revision + 1, UpdatedBy = operatorId, UpdatedAt = DateTime.UtcNow };
            if (profile == null)
            {
                await db.Insertable(updated).ExecuteCommandAsync();
            }
            else if (await db.Updateable<ChatAiUserProfile>()
                .SetColumns(x => new ChatAiUserProfile
                {
                    Enabled = updated.Enabled,
                    Persona = updated.Persona,
                    ModelCode = updated.ModelCode,
                    Revision = updated.Revision,
                    UpdatedBy = updated.UpdatedBy,
                    UpdatedAt = updated.UpdatedAt
                })
                .Where(x => x.UserId == userId && x.Revision == input.Revision)
                .ExecuteCommandAsync() == 0)
            {
                throw new UserFriendlyException("配置已被更新，请重新打开后修改。");
            }
            await db.Updateable<ChatAiReplyJob>()
                .SetColumns(x => new ChatAiReplyJob
                {
                    State = "canceled",
                    FailureCode = "profile_changed",
                    LeaseId = null,
                    LeaseUntil = null,
                    UpdatedAt = updated.UpdatedAt
                })
                .Where(x => x.BotUserId == userId && (x.State == "pending" || x.State == "running"))
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch { await unitOfWork.RollbackAsync(); throw; }
        return await GetAsync(userId, operatorId);
    }

    private async Task AuthorizeAsync(Guid operatorId)
    {
        if (!await permissions.HasPermissionCodeAsync(operatorId, PermissionCode)) throw new UserFriendlyException("没有配置 AI 角色的权限。");
    }
}
