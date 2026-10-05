using System.Security.Cryptography;
using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.OperationLogs;

public sealed class OperationLogService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<OperationLogDto>> GetListAsync(OperationLogQuery input)
    {
        RefAsync<int> total = 0;
        var items = await SelectLogs(BuildQuery(input)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc))
            .ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillUserNamesAsync(items);
        return new(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<OperationLogCursorResultDto> GetStreamAsync(Guid viewerId, OperationLogCursorQuery input)
    {
        if (input.Limit is < 1 or > 200) throw new UserFriendlyException("读取数量应在1到200条之间。");
        var filters = new OperationLogQuery
        {
            UserId = input.UserId, OrgId = input.OrgId, Method = string.IsNullOrWhiteSpace(input.Method) ? null : input.Method.Trim().ToUpperInvariant(),
            Success = input.Success, Keyword = string.IsNullOrWhiteSpace(input.Keyword) ? null : input.Keyword.Trim(),
            StartAt = ToUtc(input.StartAt), EndAt = ToUtc(input.EndAt)
        };
        if (filters.StartAt > filters.EndAt) throw new UserFriendlyException("开始时间不能晚于结束时间。");
        var filterHash = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new
        {
            filters.UserId, filters.OrgId, filters.Method, filters.Success, filters.Keyword, filters.StartAt, filters.EndAt
        })));
        var cursor = ReadCursor(input.Cursor, viewerId, filterHash);
        var query = BuildQuery(filters).Where(x => x.CreatedAt <= cursor.SnapshotAt);
        if (cursor.BeforeCreatedAt.HasValue)
        {
            // PostgreSQL行值比较可直接使用时间与UUID复合索引，避免UUID的CLR比较翻译。
            query = query.Where("(created_at, id) < (@beforeCreatedAt, @beforeId)",
                new { beforeCreatedAt = cursor.BeforeCreatedAt.Value, beforeId = cursor.BeforeId!.Value });
        }
        var items = await SelectLogs(query.OrderBy(x => x.CreatedAt, OrderByType.Desc)
                .OrderBy(x => x.Id, OrderByType.Desc))
            .Take(input.Limit + 1).ToListAsync();
        var hasMore = items.Count > input.Limit;
        if (hasMore) items.RemoveAt(items.Count - 1);
        await FillUserNamesAsync(items);
        var nextCursor = hasMore
            ? Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(cursor with
            {
                BeforeCreatedAt = items[^1].CreatedAt, BeforeId = items[^1].Id
            }))
            : null;
        return new() { Items = items, HasMore = hasMore, NextCursor = nextCursor };
    }

    private static OperationLogCursor ReadCursor(string? value, Guid viewerId, string filterHash)
    {
        if (value == null) return new(1, viewerId, filterHash, DateTime.UtcNow, null, null);
        if (string.IsNullOrWhiteSpace(value) || value.Length > 2048) throw InvalidCursor();
        OperationLogCursor? cursor;
        try
        {
            cursor = JsonSerializer.Deserialize<OperationLogCursor>(Convert.FromBase64String(value));
        }
        catch (Exception error) when (error is FormatException or JsonException)
        {
            throw InvalidCursor();
        }
        if (cursor == null || cursor.Version != 1 || cursor.ViewerId != viewerId || cursor.FilterHash != filterHash
            || cursor.SnapshotAt.Kind != DateTimeKind.Utc || cursor.SnapshotAt == default
            || !cursor.BeforeCreatedAt.HasValue || cursor.BeforeCreatedAt.Value.Kind != DateTimeKind.Utc
            || cursor.BeforeCreatedAt.Value > cursor.SnapshotAt || !cursor.BeforeId.HasValue || cursor.BeforeId == Guid.Empty)
            throw InvalidCursor();
        return cursor;
    }

    private static UserFriendlyException InvalidCursor() => new("查询位置已失效，请重新查询操作记录。");

    private static DateTime? ToUtc(DateTime? value) => value.HasValue ? value.Value.Kind switch
    {
        DateTimeKind.Local => value.Value.ToUniversalTime(),
        DateTimeKind.Unspecified => DateTime.SpecifyKind(value.Value, DateTimeKind.Utc),
        _ => value.Value
    } : null;

    private sealed record OperationLogCursor(int Version, Guid ViewerId, string FilterHash, DateTime SnapshotAt,
        DateTime? BeforeCreatedAt, Guid? BeforeId);

    private ISugarQueryable<SOperationLog> BuildQuery(OperationLogQuery input) => db.Queryable<SOperationLog>()
        .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
        .WhereIF(input.OrgId.HasValue, x => x.OrgId == input.OrgId)
        .WhereIF(!string.IsNullOrWhiteSpace(input.Method), x => x.Method == input.Method)
        .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
        .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Path.Contains(input.Keyword!))
        .WhereIF(input.StartAt.HasValue, x => x.CreatedAt >= input.StartAt)
        .WhereIF(input.EndAt.HasValue, x => x.CreatedAt <= input.EndAt);

    private static ISugarQueryable<OperationLogDto> SelectLogs(ISugarQueryable<SOperationLog> query) =>
        query.Select(x => new OperationLogDto
        {
            Id = x.Id, UserId = x.UserId, EmployeeId = x.EmployeeId, OrgId = x.OrgId, Method = x.Method,
            Path = x.Path, StatusCode = x.StatusCode, Success = x.Success, DurationMs = x.DurationMs,
            Ip = x.Ip, UserAgent = x.UserAgent, TraceId = x.TraceId, CreatedAt = x.CreatedAt
        });

    private async Task FillUserNamesAsync(List<OperationLogDto> items)
    {
        var userIds = items.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().ToList();
        if (userIds.Count == 0) return;
        var users = await db.Queryable<SUser>()
            .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
            .Where((user, info) => userIds.Contains(user.Id))
            .Select((user, info) => new { user.Id, user.Account, Name = info.Nickname ?? info.Name ?? user.Account })
            .ToListAsync();
        var userMap = users.ToDictionary(x => x.Id);
        foreach (var item in items)
        {
            if (!item.UserId.HasValue || !userMap.TryGetValue(item.UserId.Value, out var user)) continue;
            item.UserAccount = user.Account;
            item.UserName = user.Name;
        }
    }

    public Task WriteAsync(WriteOperationLogInput input) => db.Insertable(new SOperationLog
    {
        Id = IdGenerator.New(),
        UserId = input.UserId,
        EmployeeId = input.EmployeeId,
        OrgId = input.OrgId,
        Method = input.Method,
        Path = input.Path,
        StatusCode = input.StatusCode,
        Success = input.Success,
        DurationMs = input.DurationMs,
        Ip = input.Ip,
        UserAgent = input.UserAgent,
        TraceId = input.TraceId,
        CreatedAt = DateTime.UtcNow
    }).ExecuteCommandAsync();
}
