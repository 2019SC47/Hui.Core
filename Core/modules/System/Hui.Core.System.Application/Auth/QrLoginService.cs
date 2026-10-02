using System.Security.Cryptography;
using System.Text;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Microsoft.IdentityModel.Tokens;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Auth;

public sealed class QrLoginService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    AuthService authService,
    LoginLogService loginLogService) : ITransientDependency
{
    public const int TtlSeconds = 120;
    public const int PollIntervalSeconds = 2;

    public async Task<QrCreateDto> CreateAsync(string? ip, string? userAgent)
    {
        var now = DateTime.UtcNow;
        var token = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
        var expiresAt = now.AddSeconds(TtlSeconds);

        await db.Deleteable<SQrLogin>().Where(x => x.ExpiresAt < now).ExecuteCommandAsync();

        await db.Insertable(new SQrLogin
        {
            Id = IdGenerator.New(),
            TokenHash = HashToken(token),
            State = QrLoginStates.Pending,
            Platform = "public",
            Browser = Truncate(userAgent, 256),
            CreateIp = Truncate(ip, 64),
            ExpiresAt = expiresAt,
            CreatedAt = now
        }).ExecuteCommandAsync();

        return new QrCreateDto
        {
            Token = token,
            QrContent = "aster://login?t=" + token,
            ExpiresAt = expiresAt,
            PollIntervalSeconds = PollIntervalSeconds
        };
    }

    public async Task<QrStateDto> GetStateAsync(string token)
    {
        var row = await FindAsync(token);
        if (row == null)
        {
            return new QrStateDto { State = "expired", ExpiresAt = DateTime.UtcNow };
        }

        if (row.State < QrLoginStates.Confirmed && row.ExpiresAt <= DateTime.UtcNow)
        {
            return new QrStateDto { State = "expired", ExpiresAt = row.ExpiresAt };
        }

        var state = new QrStateDto
        {
            State = QrLoginStates.ToName(row.State),
            ExpiresAt = row.ExpiresAt,
            UserId = row.UserId
        };

        if (row.UserId.HasValue)
        {
            var info = await db.Queryable<SUserInfo>().Where(x => x.UserId == row.UserId.Value).FirstAsync();
            state.Nickname = info?.Nickname ?? info?.Name;
            state.Avatar = info?.Avatar;
        }

        return state;
    }

    public async Task ScanAsync(Guid userId, string token, string? ip)
    {
        var row = await RequireActiveAsync(token);
        if (row.State >= QrLoginStates.Confirmed)
        {
            throw new UserFriendlyException("该二维码已被使用或已取消。");
        }

        await db.Updateable<SQrLogin>()
            .SetColumns(x => new SQrLogin
            {
                State = QrLoginStates.Scanned,
                UserId = userId,
                ScanIp = Truncate(ip, 64),
                ScannedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == row.Id && x.State == QrLoginStates.Pending)
            .ExecuteCommandAsync();
    }

    public async Task ConfirmAsync(Guid userId, string token, string? ip)
    {
        var row = await RequireActiveAsync(token);
        if (row.State == QrLoginStates.Confirmed && row.UserId == userId)
        {
            return;
        }

        if (row.State >= QrLoginStates.Confirmed)
        {
            throw new UserFriendlyException("该二维码已被使用或已取消。");
        }

        var now = DateTime.UtcNow;
        var affected = await db.Updateable<SQrLogin>()
            .SetColumns(x => new SQrLogin
            {
                State = QrLoginStates.Confirmed,
                UserId = userId,
                ScanIp = Truncate(ip, 64),
                ScannedAt = row.ScannedAt ?? now,
                ConfirmedAt = now
            })
            .Where(x => x.Id == row.Id && x.State < QrLoginStates.Confirmed)
            .ExecuteCommandAsync();

        if (affected != 1)
        {
            throw new UserFriendlyException("该二维码已被使用或已取消。");
        }
    }

    public async Task CancelAsync(Guid userId, string token)
    {
        var row = await FindAsync(token);
        if (row == null)
        {
            return;
        }

        await db.Updateable<SQrLogin>()
            .SetColumns(x => new SQrLogin { State = QrLoginStates.Canceled })
            .Where(x => x.Id == row.Id && x.State < QrLoginStates.Confirmed)
            .ExecuteCommandAsync();
    }

    public async Task<TokenDto?> ExchangeAsync(string token, string? ip, string? userAgent)
    {
        var row = await FindAsync(token);
        if (row == null || row.State != QrLoginStates.Confirmed || row.UserId == null)
        {
            return null;
        }

        var now = DateTime.UtcNow;
        var user = await db.Queryable<SUser>()
            .Where(x => x.Id == row.UserId.Value && x.State == 1)
            .FirstAsync();
        if (user == null)
        {
            return null;
        }

        var platform = row.Platform ?? "public";
        await unitOfWork.BeginAsync();
        try
        {
            var affected = await db.Updateable<SQrLogin>()
                .SetColumns(x => new SQrLogin { State = QrLoginStates.Consumed, ConsumedAt = now })
                .Where(x => x.Id == row.Id && x.State == QrLoginStates.Confirmed)
                .ExecuteCommandAsync();
            if (affected != 1)
            {
                await unitOfWork.RollbackAsync();
                return null;
            }

            await db.Updateable<SUser>()
                .SetColumns(x => x.LastLoginAt == now)
                .Where(x => x.Id == user.Id)
                .ExecuteCommandAsync();

            var result = await authService.CreateTokenAsync(user, now, platform);
            await loginLogService.WriteAsync(new WriteLoginLogInput
            {
                UserId = user.Id,
                Account = user.Account,
                Platform = platform,
                Success = true,
                Ip = ip,
                UserAgent = userAgent
            });
            await unitOfWork.CommitAsync();
            return result;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<SQrLogin?> FindAsync(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        return await db.Queryable<SQrLogin>().Where(x => x.TokenHash == HashToken(token)).FirstAsync();
    }

    private async Task<SQrLogin> RequireActiveAsync(string token)
    {
        var row = await FindAsync(token);
        if (row == null || row.ExpiresAt <= DateTime.UtcNow || row.State >= QrLoginStates.Canceled)
        {
            throw new UserFriendlyException("二维码已失效，请在网页端刷新后重试。");
        }

        return row;
    }

    private static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return value.Length <= maxLength ? value : value[..maxLength];
    }
}
