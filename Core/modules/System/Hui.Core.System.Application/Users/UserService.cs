using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Microsoft.AspNetCore.Identity;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;
using Hui.Core.DataExport;
using Hui.Core.System.Security;

namespace Hui.Core.System.Users;

public sealed class UserService(
    ISqlSugarClient db,
    IPasswordHasher<SUser> passwordHasher,
    IUnitOfWork unitOfWork,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    private static readonly IReadOnlyList<ExportColumnDefinition<UserDto>> ExportColumns = ExportSchema.Create<UserDto>(
        new ExportColumnDefinition<UserDto> { Id = "state", Kind = ExportCellKind.Text, Value = x => x.State switch
            { 0 => "停用", 1 => "启用", 2 => "已注销", _ => throw new UserFriendlyException("存在无法识别的用户状态，请先核对数据。") } });

    public IReadOnlyList<ExportColumnInfoDto> GetExportSchema() => ExportSchema.Describe(ExportColumns);

    public async Task<UserImportValidationResult> ValidateImportFileAsync(Stream input, CancellationToken cancellationToken = default)
    {
        try
        {
            var parsed = await ExcelImportReader.ReadAsync(input, ["账号", "登录名", "姓名", "备注"], cancellationToken);
            return await ValidateImportRowsAsync(parsed.Select(row => new UserImportRow(row.Values[0], row.Values[1],
                row.Values[2], row.Values[3], row.RowNumber)).ToList(), cancellationToken);
        }
        catch (ImportValidationException error) { throw new UserFriendlyException(error.Message); }
    }

    public async Task<UserImportValidationResult> ValidateImportRowsAsync(IReadOnlyList<UserImportRow> input,
        CancellationToken cancellationToken = default)
    {
        if (input.Count is < 1 or > 5000) throw new UserFriendlyException("导入需要1至5000行数据。");
        var previousRow = 1;
        for (var index = 0; index < input.Count; index++)
        {
            var rowNumber = input[index].RowNumber ?? index + 2;
            if (rowNumber <= previousRow || rowNumber > 1048576) throw new UserFriendlyException("导入行号无效或顺序错误。");
            previousRow = rowNumber;
        }
        var rows = input.Select(row => new UserImportRow(row.Account?.Trim(), row.LoginName?.Trim(),
            row.Name?.Trim(), row.Remark, row.RowNumber)).ToList();
        var errors = new List<UserImportError>();
        var repeatedAccounts = rows.Where(row => !string.IsNullOrEmpty(row.Account)).GroupBy(row => row.Account, StringComparer.Ordinal)
            .Where(group => group.Count() > 1).Select(group => group.Key!).ToHashSet(StringComparer.Ordinal);
        var repeatedLogins = rows.Where(row => !string.IsNullOrEmpty(row.LoginName)).GroupBy(row => row.LoginName, StringComparer.Ordinal)
            .Where(group => group.Count() > 1).Select(group => group.Key!).ToHashSet(StringComparer.Ordinal);
        var accounts = rows.Where(row => !string.IsNullOrEmpty(row.Account) && row.Account.Length <= 64)
            .Select(row => row.Account!).Distinct().ToList();
        var logins = rows.Where(row => !string.IsNullOrEmpty(row.LoginName) && row.LoginName.Length <= 64)
            .Select(row => row.LoginName!).Distinct().ToList();
        var existing = accounts.Count == 0 && logins.Count == 0 ? [] : await db.Queryable<SUser>()
            .Where(user => accounts.Contains(user.Account) || logins.Contains(user.LoginName))
            .Select(user => new { user.Account, user.LoginName }).ToListAsync(cancellationToken);
        var existingAccounts = existing.Select(user => user.Account).ToHashSet(StringComparer.Ordinal);
        var existingLogins = existing.Select(user => user.LoginName).ToHashSet(StringComparer.Ordinal);
        for (var index = 0; index < rows.Count; index++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var row = rows[index];
            var rowNumber = row.RowNumber ?? index + 2;
            if (string.IsNullOrEmpty(row.Account)) errors.Add(new(rowNumber, "account", "required", "账号不能为空。"));
            else if (row.Account.Length > 64) errors.Add(new(rowNumber, "account", "tooLong", "账号不能超过64个字符。"));
            else
            {
                if (repeatedAccounts.Contains(row.Account)) errors.Add(new(rowNumber, "account", "duplicateInFile", "文件内账号重复。"));
                if (existingAccounts.Contains(row.Account)) errors.Add(new(rowNumber, "account", "alreadyExists", "账号已存在，首版导入不覆盖。"));
            }
            if (string.IsNullOrEmpty(row.LoginName)) errors.Add(new(rowNumber, "loginName", "required", "登录名不能为空。"));
            else if (row.LoginName.Length > 64) errors.Add(new(rowNumber, "loginName", "tooLong", "登录名不能超过64个字符。"));
            else
            {
                if (repeatedLogins.Contains(row.LoginName)) errors.Add(new(rowNumber, "loginName", "duplicateInFile", "文件内登录名重复。"));
                if (existingLogins.Contains(row.LoginName)) errors.Add(new(rowNumber, "loginName", "alreadyExists", "登录名已存在，首版导入不覆盖。"));
            }
            if (row.Name?.Length > 100) errors.Add(new(rowNumber, "name", "tooLong", "姓名不能超过100个字符。"));
            if (row.Remark?.Length > 500) errors.Add(new(rowNumber, "remark", "tooLong", "备注不能超过500个字符。"));
        }
        return new(rows.Count, rows.Count - errors.Select(error => error.RowNumber).Distinct().Count(), rows, errors);
    }

    public Task<MemoryStream> ExportAsync(ExportRequest<UserListInput> input, CancellationToken cancellationToken = default)
    {
        if (input.Filters == null || input.Layout == null)
            throw new UserFriendlyException("导出条件和表格布局不能为空。");
        var query = UserQuery.Build(db, input.Filters.Keyword, input.Filters.State,
            input.Filters.SortBy, input.Filters.SortDescending);
        return ExcelExportService.ExportAsync(input.Layout, ExportColumns,
            async (limit, token) => await query.Take(limit).ToListAsync(token), "用户",
            (rows, selected, token) => UserQuery.FillReferencesAsync(db, rows, selected.Contains("role"),
                selected.Contains("org"), token), cancellationToken);
    }

    public async Task<PageResult<UserDto>> GetListAsync(UserListInput input)
    {
        var query = UserQuery.Build(db, input.Keyword, input.State, input.SortBy, input.SortDescending);

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await UserQuery.FillReferencesAsync(db, items);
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

    public async Task<Guid> SaveAsync(SaveUserInput input, Guid operatorId)
    {
        if (operatorId == Guid.Empty) throw new UserFriendlyException("无法识别当前操作账号，请重新登录。");
        if (input.State is not (0 or 1)) throw new UserFriendlyException("用户状态只能为启用或停用。");
        if (input.Id == Guid.Empty) throw new UserFriendlyException("用户标识无效。");
        var account = input.Account.Trim();
        var loginName = input.LoginName.Trim();
        if (string.IsNullOrWhiteSpace(account) || string.IsNullOrWhiteSpace(loginName))
        {
            throw new UserFriendlyException("账号和登录名不能为空。");
        }

        input.Name = NormalizeOptional(input.Name);
        input.Nickname = NormalizeOptional(input.Nickname);
        input.NameEn = NormalizeOptional(input.NameEn);
        input.Avatar = NormalizeOptional(input.Avatar);
        input.Bio = NormalizeOptional(input.Bio);
        input.Language = NormalizeOptional(input.Language);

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
            var existing = await db.Queryable<SUser>().Where(x => x.Id == id).TranLock(DbLockType.Wait).FirstAsync();
            if (input.Id.HasValue && existing == null) throw new UserFriendlyException("用户已不存在，请刷新列表。");
            if (existing?.State == UserStates.Deactivated)
                throw new UserFriendlyException("账号已注销，不能通过编辑用户恢复，请取消本次保存。");
            var currentRoleIds = await db.Queryable<SUserRole>().Where(x => x.UserId == id).Select(x => x.RoleId).ToListAsync();
            var roleIds = currentRoleIds.Concat(input.RoleIds).Distinct().Order().ToList();
            var lockedRoles = await db.Queryable<SRole>().Where(x => roleIds.Contains(x.Id))
                .OrderBy(x => x.Id).TranLock(DbLockType.Wait).ToListAsync();
            if (input.RoleIds.Any(roleId => !lockedRoles.Any(role => role.Id == roleId)))
                throw new UserFriendlyException("所选角色已不存在，请刷新角色选项。");
            var administratorIds = await GetAdministratorIdsAsync([id]);
            if (input.State != UserStates.Active && (id == operatorId || administratorIds.Count > 0))
                throw new UserFriendlyException("不能停用当前登录账号或有效管理员账号。");
            if (administratorIds.Count > 0 && !await db.Queryable<SRole, SRoleFixed, SFixedRole>((role, binding, fixedRole) =>
                    role.Id == binding.RoleId && binding.FixedRoleId == fixedRole.Id)
                .Where((role, binding, fixedRole) => input.RoleIds.Contains(role.Id) && role.Enabled &&
                    fixedRole.Code == FixedRoleCodes.Administrator).AnyAsync())
                throw new UserFriendlyException("不能移除有效管理员账号的全部管理员身份。");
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

            if (input.State != UserStates.Active || !string.IsNullOrWhiteSpace(input.Password))
                await db.Deleteable<SRefreshToken>().Where(x => x.UserId == id).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task<BatchUserResult> BatchEnableAsync(BatchUserInput input) => ExecuteBatchAsync(input, null, false);

    public Task<BatchUserResult> BatchDeleteAsync(BatchUserInput input, Guid operatorId) => ExecuteBatchAsync(input, operatorId, true);

    public async Task DeleteAsync(Guid id, Guid operatorId) => await BatchDeleteAsync(new BatchUserInput { Ids = [id] }, operatorId);

    private async Task<BatchUserResult> ExecuteBatchAsync(BatchUserInput input, Guid? operatorId, bool delete)
    {
        if (input.Ids == null || input.Ids.Count is < 1 or > 500 || input.Ids.Contains(Guid.Empty))
            throw new UserFriendlyException("请选择1至500个有效用户后操作。");
        if (delete && (!operatorId.HasValue || operatorId == Guid.Empty))
            throw new UserFriendlyException("无法识别当前操作账号，请重新登录。");
        var ids = input.Ids.Distinct().Order().ToList();
        await unitOfWork.BeginAsync();
        try
        {
            var users = await db.Queryable<SUser>().Where(x => ids.Contains(x.Id)).OrderBy(x => x.Id)
                .TranLock(DbLockType.Wait).ToListAsync();
            var existingIds = users.Select(x => x.Id).ToList();
            var missingIds = ids.Except(existingIds).ToArray();
            var unchanged = 0;
            var changedIds = existingIds;
            if (delete && existingIds.Count > 0)
            {
                if (existingIds.Contains(operatorId!.Value)) throw new UserFriendlyException("不能删除当前登录账号，请取消选择后重试。");
                var roleIds = await db.Queryable<SUserRole>().Where(x => existingIds.Contains(x.UserId))
                    .Select(x => x.RoleId).Distinct().ToListAsync();
                await db.Queryable<SRole>().Where(x => roleIds.Contains(x.Id)).OrderBy(x => x.Id)
                    .TranLock(DbLockType.Wait).ToListAsync();
                if ((await GetAdministratorIdsAsync(existingIds)).Count > 0)
                    throw new UserFriendlyException("所选用户包含有效管理员账号，请取消选择后重试。");
                await db.Deleteable<SUserOrg>().Where(x => existingIds.Contains(x.UserId)).ExecuteCommandAsync();
                await db.Deleteable<SUserRole>().Where(x => existingIds.Contains(x.UserId)).ExecuteCommandAsync();
                await db.Deleteable<SUserAccount>().Where(x => existingIds.Contains(x.UserId)).ExecuteCommandAsync();
                await db.Deleteable<SRefreshToken>().Where(x => existingIds.Contains(x.UserId)).ExecuteCommandAsync();
                await searchIndexWriter.RemoveManyAsync(SearchContentTypes.User, existingIds);
                await db.Deleteable<SUserInfo>().Where(x => existingIds.Contains(x.UserId)).ExecuteCommandAsync();
                await db.Deleteable<SUser>().Where(x => existingIds.Contains(x.Id)).ExecuteCommandAsync();
            }
            else if (!delete)
            {
                if (users.Any(x => x.State == UserStates.Deactivated))
                    throw new UserFriendlyException("所选用户包含已注销账号，不能重新启用，请取消选择后重试。");
                if (users.Any(x => x.State is not (0 or 1))) throw new UserFriendlyException("所选用户存在无法识别的状态，请先核对数据。");
                changedIds = users.Where(x => x.State != UserStates.Active).Select(x => x.Id).ToList();
                unchanged = users.Count - changedIds.Count;
                if (changedIds.Count > 0)
                {
                    await db.Updateable<SUser>().SetColumns(x => new SUser { State = UserStates.Active, UpdatedAt = DateTime.UtcNow })
                        .Where(x => changedIds.Contains(x.Id) && x.State != UserStates.Active).ExecuteCommandAsync();
                    var infos = await db.Queryable<SUserInfo>().Where(x => changedIds.Contains(x.UserId)).ToListAsync();
                    var infoByUser = infos.ToDictionary(x => x.UserId);
                    var documents = users.Where(x => changedIds.Contains(x.Id)).Select(user =>
                    {
                        infoByUser.TryGetValue(user.Id, out var info);
                        var displayName = info?.Nickname ?? info?.Name ?? user.Account;
                        return new SearchIndexDocumentInput { ContentType = SearchContentTypes.User, ContentId = user.Id,
                            Title = displayName, Summary = info?.Bio, Keywords = string.Join(' ', new[] { user.Account, user.LoginName,
                                info?.Name, info?.Nickname, info?.NameEn }.Where(x => !string.IsNullOrWhiteSpace(x))),
                            Cover = info?.Avatar, AuthorId = user.Id, AuthorText = displayName, PublishedAt = user.CreatedAt };
                    }).ToArray();
                    await searchIndexWriter.UpsertManyAsync(documents);
                }
            }
            await unitOfWork.CommitAsync();
            return new BatchUserResult(ids.Count, changedIds.Count, unchanged, missingIds.Length, missingIds);
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private Task<List<Guid>> GetAdministratorIdsAsync(List<Guid> ids) =>
        db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((binding, role, roleFixed, fixedRole) =>
                binding.RoleId == role.Id && role.Id == roleFixed.RoleId && roleFixed.FixedRoleId == fixedRole.Id)
            .Where((binding, role, roleFixed, fixedRole) => ids.Contains(binding.UserId) && role.Enabled &&
                fixedRole.Code == FixedRoleCodes.Administrator)
            .Select((binding, role, roleFixed, fixedRole) => binding.UserId).Distinct().ToListAsync();

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

