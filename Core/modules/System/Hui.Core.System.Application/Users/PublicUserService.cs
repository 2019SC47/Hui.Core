using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Users;

public sealed class PublicUserService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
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
                Bio = info.Bio
            })
            .FirstAsync();

        return profile ?? throw new UserFriendlyException("用户不存在或已禁用。");
    }

    public async Task UpdateProfileAsync(Guid userId, UpdateProfileInput input)
    {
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

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
