using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Microsoft.AspNetCore.Identity;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Users;

public sealed class UserService(
    ISqlSugarClient db,
    IPasswordHasher<SUser> passwordHasher,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public async Task<PageResult<UserDto>> GetListAsync(UserListInput input)
    {
        var query = db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), (user, info) =>
                user.Account.Contains(input.Keyword!) ||
                user.LoginName.Contains(input.Keyword!) ||
                info.Name!.Contains(input.Keyword!) ||
                info.Nickname!.Contains(input.Keyword!))
            .WhereIF(input.State.HasValue, (user, info) => user.State == input.State)
            .OrderBy((user, info) => user.CreatedAt, OrderByType.Desc)
            .Select((user, info) => new UserDto
            {
                Id = user.Id,
                Account = user.Account,
                LoginName = user.LoginName,
                State = user.State,
                Name = info.Name,
                Nickname = info.Nickname,
                Avatar = info.Avatar,
                LastLoginAt = user.LastLoginAt,
                Remark = user.Remark
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (items.Count > 0)
        {
            var userIds = items.Select(x => x.Id).ToList();
            var roleRows = await db.Queryable<SUserRole, SRole>((userRole, role) => new object[]
                {
                    JoinType.Inner, userRole.RoleId == role.Id
                })
                .Where((userRole, role) => userIds.Contains(userRole.UserId))
                .Select((userRole, role) => new { userRole.UserId, role.Name })
                .ToListAsync();
            var orgRows = await db.Queryable<SUserOrg, SOrg>((userOrg, org) => new object[]
                {
                    JoinType.Inner, userOrg.OrgId == org.Id
                })
                .Where((userOrg, org) => userIds.Contains(userOrg.UserId))
                .Select((userOrg, org) => new { userOrg.UserId, org.Name })
                .ToListAsync();
            var roleMap = roleRows.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.Select(v => v.Name).Distinct().ToList());
            var orgMap = orgRows.GroupBy(x => x.UserId).ToDictionary(x => x.Key, x => x.Select(v => v.Name).Distinct().ToList());
            foreach (var item in items)
            {
                item.RoleNames = roleMap.GetValueOrDefault(item.Id) ?? [];
                item.OrgNames = orgMap.GetValueOrDefault(item.Id) ?? [];
            }
        }
        return new PageResult<UserDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task ResetPasswordAsync(Guid id, ResetUserPasswordInput input)
    {
        var password = input.NewPassword.Trim();
        if (password.Length < 8) throw new UserFriendlyException("新密码至少 8 位。");
        var user = await db.Queryable<SUser>().Where(x => x.Id == id).FirstAsync();
        if (user == null) throw new UserFriendlyException("用户不存在。");

        await unitOfWork.BeginAsync();
        try
        {
            var passwordHash = passwordHasher.HashPassword(user, password);
            await db.Updateable<SUser>()
                .SetColumns(x => new SUser { PasswordHash = passwordHash, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == id)
                .ExecuteCommandAsync();
            await db.Deleteable<SRefreshToken>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<UserDetailDto?> GetAsync(Guid id)
    {
        var user = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((u, i) => u.Id == i.UserId)
            .Where((u, i) => u.Id == id)
            .Select((u, i) => new UserDetailDto
            {
                Id = u.Id,
                Account = u.Account,
                LoginName = u.LoginName,
                State = u.State,
                Name = i.Name,
                Nickname = i.Nickname,
                NameEn = i.NameEn,
                Avatar = i.Avatar,
                Gender = i.Gender,
                Birthday = i.Birthday,
                Bio = i.Bio,
                Language = i.Language,
                LastLoginAt = u.LastLoginAt,
                Remark = u.Remark
            })
            .FirstAsync();

        if (user == null)
        {
            return null;
        }

        user.RoleIds = await db.Queryable<SUserRole>()
            .Where(x => x.UserId == id)
            .Select(x => x.RoleId)
            .ToListAsync();
        user.Orgs = await db.Queryable<SUserOrg>()
            .Where(x => x.UserId == id)
            .Select(x => new UserOrgInput { OrgId = x.OrgId, IsPrimary = x.IsPrimary })
            .ToListAsync();
        return user;
    }

    public async Task<Guid> SaveAsync(SaveUserInput input)
    {
        var account = input.Account.Trim();
        var loginName = input.LoginName.Trim();
        if (string.IsNullOrWhiteSpace(account) || string.IsNullOrWhiteSpace(loginName))
        {
            throw new UserFriendlyException("账号和登录名不能为空。");
        }

        var id = input.Id ?? IdGenerator.New();
        var duplicate = await db.Queryable<SUser>()
            .Where(x => x.Id != id && (x.Account == account || x.LoginName == loginName))
            .AnyAsync();
        if (duplicate)
        {
            throw new UserFriendlyException("账号或登录名已存在。");
        }

        if (input.Orgs.Count(x => x.IsPrimary) > 1)
        {
            throw new UserFriendlyException("只能设置一个主组织。");
        }

        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var existing = await db.Queryable<SUser>().Where(x => x.Id == id).FirstAsync();
            if (existing == null)
            {
                if (string.IsNullOrWhiteSpace(input.Password))
                {
                    throw new UserFriendlyException("新增用户必须设置密码。");
                }

                var user = new SUser
                {
                    Id = id,
                    Account = account,
                    LoginName = loginName,
                    State = input.State,
                    Remark = input.Remark,
                    CreatedAt = now
                };
                user.PasswordHash = passwordHasher.HashPassword(user, input.Password);
                await db.Insertable(user).ExecuteCommandAsync();
            }
            else
            {
                existing.Account = account;
                existing.LoginName = loginName;
                existing.State = input.State;
                existing.Remark = input.Remark;
                existing.UpdatedAt = now;
                if (!string.IsNullOrWhiteSpace(input.Password))
                {
                    existing.PasswordHash = passwordHasher.HashPassword(existing, input.Password);
                }
                await db.Updateable(existing).ExecuteCommandAsync();
            }

            var info = new SUserInfo
            {
                UserId = id,
                Name = input.Name,
                Nickname = input.Nickname,
                NameEn = input.NameEn,
                Avatar = input.Avatar,
                Gender = input.Gender,
                Birthday = input.Birthday,
                Bio = input.Bio,
                Language = input.Language,
                CreatedAt = now,
                UpdatedAt = now
            };
            await db.Storageable(info).WhereColumns(x => x.UserId).ExecuteCommandAsync();

            await db.Deleteable<SUserRole>().Where(x => x.UserId == id).ExecuteCommandAsync();
            if (input.RoleIds.Count > 0)
            {
                var roles = input.RoleIds.Distinct().Select(roleId => new SUserRole
                {
                    UserId = id,
                    RoleId = roleId,
                    CreatedAt = now
                }).ToList();
                await db.Insertable(roles).ExecuteCommandAsync();
            }

            await db.Deleteable<SUserOrg>().Where(x => x.UserId == id).ExecuteCommandAsync();
            if (input.Orgs.Count > 0)
            {
                var orgs = input.Orgs.GroupBy(x => x.OrgId).Select(x => new SUserOrg
                {
                    UserId = id,
                    OrgId = x.Key,
                    IsPrimary = x.First().IsPrimary,
                    CreatedAt = now
                }).ToList();
                await db.Insertable(orgs).ExecuteCommandAsync();
            }

            if (input.State == UserStates.Active)
            {
                var displayName = input.Nickname ?? input.Name ?? account;
                await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.User,
                    ContentId = id,
                    Title = displayName,
                    Summary = input.Bio,
                    Keywords = string.Join(' ', new[] { account, loginName, input.Name, input.Nickname, input.NameEn }.Where(x => !string.IsNullOrWhiteSpace(x))),
                    Cover = input.Avatar,
                    AuthorId = id,
                    AuthorText = displayName,
                    PublishedAt = existing?.CreatedAt ?? now
                });
            }
            else
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.User, id);
            }

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SUserOrg>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await db.Deleteable<SUserRole>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await db.Deleteable<SUserAccount>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await db.Deleteable<SRefreshToken>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.User, id);
            await db.Deleteable<SUserInfo>().Where(x => x.UserId == id).ExecuteCommandAsync();
            await db.Deleteable<SUser>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}

