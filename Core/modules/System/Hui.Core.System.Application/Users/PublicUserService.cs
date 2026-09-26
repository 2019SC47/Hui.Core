using Hui.Core.System.Entities;
using Hui.Core.Storage;
using Hui.Core.Storage.Files;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Users;

public sealed class PublicUserService(ISqlSugarClient db, IUnitOfWork unitOfWork, StorageService storageService) : ITransientDependency
{
    public async Task<List<PublicUserDto>> GetBatchAsync(List<Guid> ids)
    {
        ids = ids.Where(x => x != Guid.Empty).Distinct().Take(200).ToList();
        if (ids.Count == 0)
        {
            return [];
        }

        return await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => user.State == 1 && ids.Contains(user.Id))
            .Select((user, info) => new PublicUserDto
            {
                Id = user.Id,
                Account = user.Account,
                Nickname = info.Nickname ?? info.Name ?? user.Account,
                Avatar = info.Avatar
            })
            .ToListAsync();
    }

    public async Task<ProfileDto> GetProfileAsync(Guid userId)
    {
        var profile = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => user.Id == userId && user.State == 1)
            .Select((user, info) => new ProfileDto
            {
                UserId = user.Id,
                Account = user.Account,
                LoginName = user.LoginName,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                Gender = info.Gender,
                Birthday = info.Birthday,
                Bio = info.Bio,
                Language = info.Language
            })
            .FirstAsync();

        return profile ?? throw new UserFriendlyException("用户不存在或已禁用。");
    }

    public async Task<PublicUserProfileDto> GetPublicProfileAsync(Guid userId)
    {
        var profile = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => user.Id == userId && user.State == 1)
            .Select((user, info) => new PublicUserProfileDto
            {
                UserId = user.Id,
                Account = user.Account,
                Nickname = info.Nickname ?? info.Name ?? user.Account,
                Avatar = info.Avatar,
                Gender = info.Gender,
                Bio = info.Bio,
                CreatedAt = user.CreatedAt
            })
            .FirstAsync();

        return profile ?? throw new UserFriendlyException("用户不存在或已禁用。");
    }

    public async Task UpdateProfileAsync(Guid userId, UpdateProfileInput input)
    {
        if (input.Gender.HasValue && input.Gender != UserGenders.Male && input.Gender != UserGenders.Female)
        {
            throw new UserFriendlyException("gender 只支持 1=男、2=女，未设置请传 null。");
        }
        if (input.Birthday.HasValue && input.Birthday.Value.Date > DateTime.UtcNow.Date)
        {
            throw new UserFriendlyException("生日不能晚于今天。");
        }

        input.Name = NormalizeOptional(input.Name);
        input.Nickname = NormalizeOptional(input.Nickname);
        input.Avatar = NormalizeOptional(input.Avatar);
        input.Bio = NormalizeOptional(input.Bio);
        input.Language = NormalizeOptional(input.Language);

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (!await db.Queryable<SUser>().AnyAsync(x => x.Id == userId && x.State == 1))
            {
                throw new UserFriendlyException("用户不存在或已禁用。");
            }

            var exists = await db.Queryable<SUserInfo>().AnyAsync(x => x.UserId == userId);
            if (exists)
            {
                await db.Updateable<SUserInfo>()
                    .SetColumns(x => new SUserInfo
                    {
                        Name = input.Name,
                        Nickname = input.Nickname,
                        Avatar = input.Avatar,
                        Gender = input.Gender,
                        Birthday = input.Birthday,
                        Bio = input.Bio,
                        Language = input.Language,
                        UpdatedBy = userId,
                        UpdatedAt = now
                    })
                    .Where(x => x.UserId == userId)
                    .ExecuteCommandAsync();
            }
            else
            {
                await db.Insertable(new SUserInfo
                {
                    UserId = userId,
                    Name = input.Name,
                    Nickname = input.Nickname,
                    Avatar = input.Avatar,
                    Gender = input.Gender,
                    Birthday = input.Birthday,
                    Bio = input.Bio,
                    Language = input.Language,
                    CreatedBy = userId,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }

            var avatarFileIds = StorageService.TryGetFileIdFromContentUrl(input.Avatar, out var avatarFileId)
                ? new[] { avatarFileId }
                : Array.Empty<Guid>();
            await storageService.SyncRelationsAsync(StorageBizTypes.Avatar, userId, avatarFileIds, userId);

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
