using System.Security.Cryptography;
using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Auth;

public sealed class LoginLogService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<LoginLogDto>> GetListAsync(LoginLogQuery input)
    {
        RefAsync<int> total = 0;
        var items = await SelectLogs(BuildQuery(NormalizeFilters(input)).OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)).ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<LoginLogCursorResultDto> GetStreamAsync(Guid viewerId, LoginLogQuery input)
    {
        if (viewerId == Guid.Empty) throw new UnauthorizedAccessException();
        if (input.Limit is < 1 or > 200) throw new UserFriendlyException("读取数量应在1到200条之间。");
        var filters = NormalizeFilters(input);
        var filterHash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new
        {
            filters.UserId, filters.Account, filters.Platform, filters.Success, filters.StartAt, filters.EndAt
        })));
        var cursor = ReadCursor(input.Cursor, viewerId, filterHash);
        var query = BuildQuery(filters).Where(x => x.CreatedAt <= cursor.SnapshotAt);
        if (cursor.BeforeCreatedAt.HasValue)
        {
            // PostgreSQL行值比较让时间与UUID复合索引直接定位，无需深OFFSET。
            query = query.Where("(created_at, id) < (@beforeCreatedAt, @beforeId)",
                new { beforeCreatedAt = cursor.BeforeCreatedAt.Value, beforeId = cursor.BeforeId!.Value });
        }
        var items = await SelectLogs(query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .OrderBy(x => x.Id, OrderByType.Desc)).Take(input.Limit + 1).ToListAsync();
        var hasMore = items.Count > input.Limit;
        if (hasMore) items.RemoveAt(items.Count - 1);
        var nextCursor = hasMore ? Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(cursor with
        {
            BeforeCreatedAt = items[^1].CreatedAt, BeforeId = items[^1].Id
        })) : null;
        return new() { Items = items, HasMore = hasMore, NextCursor = nextCursor };
    }

    private static LoginLogCursor ReadCursor(string? value, Guid viewerId, string filterHash)
    {
        if (value == null) return new(1, viewerId, filterHash, DateTime.UtcNow, null, null);
        if (string.IsNullOrWhiteSpace(value) || value.Length > 2048) throw InvalidCursor();
        LoginLogCursor? cursor;
        try { cursor = JsonSerializer.Deserialize<LoginLogCursor>(Convert.FromBase64String(value)); }
        catch (Exception error) when (error is FormatException or JsonException) { throw InvalidCursor(); }
        if (cursor == null || cursor.Version != 1 || cursor.ViewerId != viewerId || cursor.FilterHash != filterHash
            || cursor.SnapshotAt.Kind != DateTimeKind.Utc || cursor.SnapshotAt == default
            || !cursor.BeforeCreatedAt.HasValue || cursor.BeforeCreatedAt.Value.Kind != DateTimeKind.Utc
            || cursor.BeforeCreatedAt.Value > cursor.SnapshotAt || !cursor.BeforeId.HasValue || cursor.BeforeId == Guid.Empty)
            throw InvalidCursor();
        return cursor;
    }

    private static UserFriendlyException InvalidCursor() => new("查询位置已失效，请重新查询登录记录。");
    private static DateTime? ToUtc(DateTime? value) => value.HasValue ? value.Value.Kind switch
    {
        DateTimeKind.Local => value.Value.ToUniversalTime(),
        DateTimeKind.Unspecified => DateTime.SpecifyKind(value.Value, DateTimeKind.Utc),
        _ => value.Value
    } : null;
    private sealed record LoginLogCursor(int Version, Guid ViewerId, string FilterHash, DateTime SnapshotAt,
        DateTime? BeforeCreatedAt, Guid? BeforeId);

    private static LoginLogQuery NormalizeFilters(LoginLogQuery input)
    {
        var filters = new LoginLogQuery
        {
            UserId = input.UserId, Account = string.IsNullOrWhiteSpace(input.Account) ? null : input.Account.Trim(),
            Platform = string.IsNullOrWhiteSpace(input.Platform) ? null : input.Platform.Trim(),
            Success = input.Success, StartAt = ToUtc(input.StartAt), EndAt = ToUtc(input.EndAt)
        };
        if (filters.Account?.Length > 64 || filters.Platform?.Length > 32)
            throw new UserFriendlyException("账号或平台查询内容过长。");
        if (filters.StartAt > filters.EndAt) throw new UserFriendlyException("开始时间不能晚于结束时间。");
        return filters;
    }

    private ISugarQueryable<SLoginLog> BuildQuery(LoginLogQuery input) => db.Queryable<SLoginLog>()
        .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
        .WhereIF(!string.IsNullOrWhiteSpace(input.Account), x => x.Account.Contains(input.Account!))
        .WhereIF(!string.IsNullOrWhiteSpace(input.Platform), x => x.Platform == input.Platform)
        .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
        .WhereIF(input.StartAt.HasValue, x => x.CreatedAt >= input.StartAt)
        .WhereIF(input.EndAt.HasValue, x => x.CreatedAt <= input.EndAt);

    private static ISugarQueryable<LoginLogDto> SelectLogs(ISugarQueryable<SLoginLog> query) => query.Select(x => new LoginLogDto
    {
        Id = x.Id, UserId = x.UserId, Account = x.Account, Platform = x.Platform, Success = x.Success,
        FailureReason = x.FailureReason, Ip = x.Ip, UserAgent = x.UserAgent, CreatedAt = x.CreatedAt
    });

    public Task WriteAsync(WriteLoginLogInput input) => db.Insertable(new SLoginLog
    {
        Id = IdGenerator.New(),
        UserId = input.UserId,
        Account = input.Account.Trim(),
        Platform = input.Platform.Trim(),
        Success = input.Success,
        FailureReason = string.IsNullOrWhiteSpace(input.FailureReason) ? null : input.FailureReason.Trim(),
        Ip = string.IsNullOrWhiteSpace(input.Ip) ? null : input.Ip.Trim(),
        UserAgent = string.IsNullOrWhiteSpace(input.UserAgent) ? null : input.UserAgent.Trim(),
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
}
