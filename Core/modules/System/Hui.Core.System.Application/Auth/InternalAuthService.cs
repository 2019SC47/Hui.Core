using System.Security.Cryptography;
using Hui.Core.System.Entities;
using Hui.Core.System.Blacklists;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Caching.Memory;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Auth;

public sealed class InternalAuthService(
    ISqlSugarClient db,
    IPasswordHasher<SUser> passwordHasher,
    IMemoryCache cache,
    AuthService authService,
    BlacklistService blacklistService) : ITransientDependency
{
    private const int TicketMinutes = 5;

    public async Task<InternalPrepareLoginResult?> PrepareAsync(InternalPrepareLoginInput input)
    {
        var account = input.Account.Trim();
        var user = await db.Queryable<SUser>()
            .Where(x => x.State == 1 && (x.Account == account || x.LoginName == account))
            .FirstAsync();
        if (user == null)
        {
            return null;
        }
        if (await blacklistService.IsUserBlockedAsync(user.Id))
        {
            return null;
        }

        var verifyResult = passwordHasher.VerifyHashedPassword(user, user.PasswordHash, input.Password);
        if (verifyResult == PasswordVerificationResult.Failed)
        {
            return null;
        }

        var organizations = await LoadOrganizationsAsync(user.Id);
        if (organizations.Count == 0)
        {
            throw new UserFriendlyException("当前账号没有可用的组织和部门。");
        }

        var ticket = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var expiresAt = DateTime.UtcNow.AddMinutes(TicketMinutes);
        cache.Set(GetCacheKey(ticket), user.Id, expiresAt);

        return new InternalPrepareLoginResult
        {
            LoginTicket = ticket,
            ExpiresAt = expiresAt,
            Organizations = organizations
        };
    }

    public async Task<TokenDto?> LoginAsync(InternalLoginInput input)
    {
        if (string.IsNullOrWhiteSpace(input.LoginTicket) ||
            !cache.TryGetValue<Guid>(GetCacheKey(input.LoginTicket.Trim()), out var userId))
        {
            return null;
        }

        var user = await db.Queryable<SUser>().Where(x => x.Id == userId && x.State == 1).FirstAsync();
        if (user == null)
        {
            cache.Remove(GetCacheKey(input.LoginTicket.Trim()));
            return null;
        }
        if (await blacklistService.IsUserBlockedAsync(user.Id))
        {
            cache.Remove(GetCacheKey(input.LoginTicket.Trim()));
            return null;
        }

        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.OrgId == input.OrgId && x.State == 1)
            .FirstAsync();
        if (employee == null)
        {
            throw new UserFriendlyException("所选组织下没有可用员工身份。");
        }
        await EnsureOrgUsableAsync(employee);

        cache.Remove(GetCacheKey(input.LoginTicket.Trim()));
        return await authService.CreateTokenAsync(
            user,
            DateTime.UtcNow,
            "internal",
            employee.Id,
            employee.OrgId,
            employee.TopDeptId,
            employee.DeptId);
    }

    public async Task<List<InternalLoginOrgDto>> GetMyOrganizationsAsync(Guid userId)
    {
        var user = await LoadUsableUserAsync(userId);
        if (user == null)
        {
            throw new UserFriendlyException("当前账号不可用。");
        }

        return await LoadOrganizationsAsync(user.Id);
    }

    public async Task<TokenDto> SwitchOrganizationAsync(Guid userId, Guid orgId)
    {
        var user = await LoadUsableUserAsync(userId);
        if (user == null)
        {
            throw new UserFriendlyException("当前账号不可用。");
        }

        var employee = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == user.Id && x.OrgId == orgId && x.State == 1)
            .FirstAsync();
        if (employee == null)
        {
            throw new UserFriendlyException("当前账号在该组织下没有可用的员工身份。");
        }
        await EnsureOrgUsableAsync(employee);

        return await authService.CreateTokenAsync(
            user,
            DateTime.UtcNow,
            "internal",
            employee.Id,
            employee.OrgId,
            employee.TopDeptId,
            employee.DeptId);
    }

    private async Task<SUser?> LoadUsableUserAsync(Guid userId)
    {
        var user = await db.Queryable<SUser>().Where(x => x.Id == userId && x.State == 1).FirstAsync();
        if (user == null || await blacklistService.IsUserBlockedAsync(user.Id))
        {
            return null;
        }

        return user;
    }

    private async Task<List<InternalLoginOrgDto>> LoadOrganizationsAsync(Guid userId)
    {
        var employees = await db.Queryable<SEmployee>()
            .Where(x => x.UserId == userId && x.State == 1)
            .ToListAsync();
        if (employees.Count == 0)
        {
            throw new UserFriendlyException("当前账号没有可用的内部员工身份。");
        }

        var orgIds = employees.Select(x => x.OrgId).Distinct().ToList();
        var deptIds = employees.SelectMany(x => new[] { x.TopDeptId, x.DeptId }).Distinct().ToList();
        var orgs = await db.Queryable<SOrg>().Where(x => orgIds.Contains(x.Id) && x.Enabled).ToListAsync();
        var departments = await db.Queryable<SDepartment>().Where(x => deptIds.Contains(x.Id) && x.Enabled).ToListAsync();
        var orgMap = orgs.ToDictionary(x => x.Id);
        var deptMap = departments.ToDictionary(x => x.Id);

        return employees
            .Where(x => orgMap.ContainsKey(x.OrgId) && deptMap.ContainsKey(x.TopDeptId) && deptMap.ContainsKey(x.DeptId))
            .Select(x => new InternalLoginOrgDto
            {
                EmployeeId = x.Id,
                OrgId = x.OrgId,
                OrgName = orgMap[x.OrgId].Name,
                TopDeptId = x.TopDeptId,
                TopDeptName = deptMap[x.TopDeptId].Name,
                DeptId = x.DeptId,
                DeptName = deptMap[x.DeptId].Name
            })
            .OrderBy(x => x.OrgName)
            .ToList();
    }

    private async Task EnsureOrgUsableAsync(SEmployee employee)
    {
        var orgEnabled = await db.Queryable<SOrg>().AnyAsync(x => x.Id == employee.OrgId && x.Enabled);
        var requiredDeptIds = employee.TopDeptId == employee.DeptId
            ? new[] { employee.DeptId }
            : new[] { employee.TopDeptId, employee.DeptId };
        var enabledDeptCount = await db.Queryable<SDepartment>()
            .CountAsync(x => x.OrgId == employee.OrgId && x.Enabled && requiredDeptIds.Contains(x.Id));
        if (!orgEnabled || enabledDeptCount != requiredDeptIds.Length)
        {
            throw new UserFriendlyException("所选组织或部门已禁用。");
        }
    }

    private static string GetCacheKey(string ticket) => $"aster:internal-login:{ticket}";
}
