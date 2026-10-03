using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Hui.Core.System.Entities;
using Hui.Core.Search;
using Hui.Core.System.Blacklists;
using Hui.Core.System.Security;
using Hui.Core.UnitOfWork;
using Hui.Core.Identifiers;
using Hui.Core.System.Users;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Auth;

public sealed class AuthService(
    ISqlSugarClient db,
    IPasswordHasher<SUser> passwordHasher,
    IOptions<JwtOptions> jwtOptions,
    IUnitOfWork unitOfWork,
    BlacklistService blacklistService,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    private readonly JwtOptions _jwt = jwtOptions.Value;

    public async Task<TokenDto?> LoginAsync(LoginInput input)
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

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            if (verifyResult == PasswordVerificationResult.SuccessRehashNeeded)
            {
                var passwordHash = passwordHasher.HashPassword(user, input.Password);
                await db.Updateable<SUser>()
                    .SetColumns(x => x.PasswordHash == passwordHash)
                    .Where(x => x.Id == user.Id)
                    .ExecuteCommandAsync();
            }

            await db.Updateable<SUser>()
                .SetColumns(x => x.LastLoginAt == now)
                .Where(x => x.Id == user.Id)
                .ExecuteCommandAsync();

            var token = await CreateTokenAsync(user, now, "public");
            await unitOfWork.CommitAsync();
            return token;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<TokenDto> RegisterAsync(RegisterInput input)
    {
        var loginName = input.LoginName.Trim();
        if (loginName.Length < 3 || loginName.Length > 64)
        {
            throw new Volo.Abp.UserFriendlyException("登录名长度需为 3-64 个字符。");
        }

        if (input.Password.Length < 6 || input.Password.Length > 128)
        {
            throw new Volo.Abp.UserFriendlyException("密码长度需为 6-128 个字符。");
        }

        if (await db.Queryable<SUser>().AnyAsync(x => x.LoginName == loginName))
        {
            throw new Volo.Abp.UserFriendlyException("登录名已存在。");
        }

        var now = DateTime.UtcNow;
        var userId = IdGenerator.New();
        var nickname = string.IsNullOrWhiteSpace(input.Nickname) ? loginName : input.Nickname.Trim();
        var user = new SUser
        {
            Id = userId,
            Account = $"U{userId:N}",
            LoginName = loginName,
            State = 1,
            CreatedAt = now
        };
        user.PasswordHash = passwordHasher.HashPassword(user, input.Password);

        await unitOfWork.BeginAsync();
        try
        {
            await db.Insertable(user).ExecuteCommandAsync();
            await db.Insertable(new SUserInfo
            {
                UserId = userId,
                Nickname = nickname,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
            {
                ContentType = SearchContentTypes.User,
                ContentId = userId,
                Title = nickname,
                Keywords = $"{user.Account} {loginName}",
                AuthorId = userId,
                AuthorText = nickname,
                PublishedAt = now
            });

            var token = await CreateTokenAsync(user, now, "public");
            await unitOfWork.CommitAsync();
            return token;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task<TokenDto?> RefreshAsync(string refreshToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return null;
        }

        var tokenHash = HashToken(refreshToken);
        var now = DateTime.UtcNow;

        await unitOfWork.BeginAsync();
        try
        {
            var storedToken = await db.Queryable<SRefreshToken>()
                .Where(x => x.TokenHash == tokenHash && x.ExpiresAt > now)
                .FirstAsync();

            if (storedToken == null)
            {
                await unitOfWork.RollbackAsync();
                return null;
            }

            var user = await db.Queryable<SUser>()
                .Where(x => x.Id == storedToken.UserId && x.State == 1)
                .FirstAsync();

            if (user == null)
            {
                await unitOfWork.RollbackAsync();
                return null;
            }
            if (await blacklistService.IsUserBlockedAsync(user.Id))
            {
                await unitOfWork.RollbackAsync();
                return null;
            }

            var deleted = await db.Deleteable<SRefreshToken>()
                .Where(x => x.Id == storedToken.Id && x.TokenHash == tokenHash)
                .ExecuteCommandAsync();

            if (deleted != 1)
            {
                await unitOfWork.RollbackAsync();
                return null;
            }

            var token = await CreateTokenAsync(
                user,
                now,
                storedToken.Platform ?? "public",
                storedToken.EmployeeId,
                storedToken.OrgId,
                storedToken.TopDeptId,
                storedToken.DeptId);
            await unitOfWork.CommitAsync();
            return token;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task RevokeRefreshTokenAsync(string refreshToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return;
        }

        var tokenHash = HashToken(refreshToken);
        await db.Deleteable<SRefreshToken>()
            .Where(x => x.TokenHash == tokenHash)
            .ExecuteCommandAsync();
    }

    public Task RevokeAllRefreshTokensAsync(Guid userId) =>
        db.Deleteable<SRefreshToken>()
            .Where(x => x.UserId == userId)
            .ExecuteCommandAsync();

    public async Task<AuthMeDto> GetMeAsync(
        Guid userId,
        string account,
        string platform,
        Guid? employeeId,
        Guid? orgId,
        Guid? topDeptId,
        Guid? deptId)
    {
        var userInfo = await db.Queryable<SUserInfo>()
            .Where(x => x.UserId == userId)
            .FirstAsync();

        return new AuthMeDto
        {
            UserId = userId,
            Account = account,
            Name = userInfo?.Nickname ?? userInfo?.Name ?? account,
            Avatar = userInfo?.Avatar,
            Platform = platform,
            EmployeeId = employeeId,
            OrgId = orgId,
            TopDeptId = topDeptId,
            DeptId = deptId
        };
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordInput input)
    {
        var user = await db.Queryable<SUser>()
            .Where(x => x.Id == userId && x.State == 1)
            .FirstAsync() ?? throw new UserFriendlyException("用户不存在或已禁用。");

        if (passwordHasher.VerifyHashedPassword(user, user.PasswordHash, input.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            throw new UserFriendlyException("当前密码错误。");
        }

        var passwordHash = passwordHasher.HashPassword(user, input.NewPassword);
        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SUser>()
                .SetColumns(x => new SUser
                {
                    PasswordHash = passwordHash,
                    UpdatedBy = userId,
                    UpdatedAt = DateTime.UtcNow
                })
                .Where(x => x.Id == userId)
                .ExecuteCommandAsync();

            await db.Deleteable<SRefreshToken>()
                .Where(x => x.UserId == userId)
                .ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeactivateAsync(Guid userId, string platform, DeactivateAccountInput input)
    {
        if (!string.Equals(platform, "public", StringComparison.OrdinalIgnoreCase))
            throw new UserFriendlyException("内部工作账号不能通过用户端注销，请联系管理员处理。");

        var user = await db.Queryable<SUser>()
            .Where(x => x.Id == userId && x.State == UserStates.Active)
            .FirstAsync() ?? throw new UserFriendlyException("用户不存在或账号已不可用。");
        if (passwordHasher.VerifyHashedPassword(user, user.PasswordHash, input.CurrentPassword) == PasswordVerificationResult.Failed)
            throw new UserFriendlyException("当前密码错误。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<SUser>()
                .SetColumns(x => new SUser
                {
                    State = UserStates.Deactivated,
                    UpdatedBy = userId,
                    UpdatedAt = now
                })
                .Where(x => x.Id == userId && x.State == UserStates.Active)
                .ExecuteCommandAsync();
            if (affected == 0) throw new UserFriendlyException("账号状态已变化，请刷新后重试。");

            await db.Deleteable<SRefreshToken>().Where(x => x.UserId == userId).ExecuteCommandAsync();
            await searchIndexWriter.RemoveAsync(SearchContentTypes.User, userId);
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }


    public async Task<TokenDto> CreateTokenAsync(
        SUser user,
        DateTime now,
        string platform,
        Guid? employeeId = null,
        Guid? orgId = null,
        Guid? topDeptId = null,
        Guid? deptId = null)
    {
        var accessTokenExpiresAt = now.AddMinutes(_jwt.AccessTokenMinutes);
        var refreshTokenExpiresAt = now.AddDays(_jwt.RefreshTokenDays);

        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim("Uid", user.Id.ToString()),
            new Claim("Account", user.Account),
            new Claim("Platform", platform),
            new Claim(JwtRegisteredClaimNames.Jti, IdGenerator.New().ToString())
        };

        if (employeeId.HasValue) claims.Add(new Claim("EmployeeId", employeeId.Value.ToString()));
        if (orgId.HasValue) claims.Add(new Claim("OrgId", orgId.Value.ToString()));
        if (topDeptId.HasValue) claims.Add(new Claim("TopDeptId", topDeptId.Value.ToString()));
        if (deptId.HasValue) claims.Add(new Claim("DeptId", deptId.Value.ToString()));

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.SigningKey));
        var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: now,
            expires: accessTokenExpiresAt,
            signingCredentials: credentials);

        var accessToken = new JwtSecurityTokenHandler().WriteToken(jwt);
        var refreshToken = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(64));

        await db.Insertable(new SRefreshToken
        {
            Id = IdGenerator.New(),
            UserId = user.Id,
            Platform = platform,
            EmployeeId = employeeId,
            OrgId = orgId,
            TopDeptId = topDeptId,
            DeptId = deptId,
            TokenHash = HashToken(refreshToken),
            ExpiresAt = refreshTokenExpiresAt,
            CreatedAt = now
        }).ExecuteCommandAsync();

        return new TokenDto
        {
            UserId = user.Id,
            Platform = platform,
            EmployeeId = employeeId,
            OrgId = orgId,
            TopDeptId = topDeptId,
            DeptId = deptId,
            AccessToken = accessToken,
            ExpiresIn = _jwt.AccessTokenMinutes * 60,
            RefreshToken = refreshToken,
            RefreshTokenExpiresAt = refreshTokenExpiresAt
        };
    }

    private static string HashToken(string token)
    {
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }
}

