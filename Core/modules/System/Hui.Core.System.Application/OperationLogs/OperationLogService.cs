using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.OperationLogs;

public sealed class OperationLogService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<OperationLogDto>> GetListAsync(OperationLogQuery input)
    {
        var query = db.Queryable<SOperationLog>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(input.OrgId.HasValue, x => x.OrgId == input.OrgId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Method), x => x.Method == input.Method)
            .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x => x.Path.Contains(input.Keyword!))
            .WhereIF(input.StartAt.HasValue, x => x.CreatedAt >= input.StartAt)
            .WhereIF(input.EndAt.HasValue, x => x.CreatedAt <= input.EndAt)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new OperationLogDto
            {
                Id = x.Id,
                UserId = x.UserId,
                EmployeeId = x.EmployeeId,
                OrgId = x.OrgId,
                Method = x.Method,
                Path = x.Path,
                StatusCode = x.StatusCode,
                Success = x.Success,
                DurationMs = x.DurationMs,
                Ip = x.Ip,
                UserAgent = x.UserAgent,
                TraceId = x.TraceId,
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        var userIds = items.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().ToList();
        if (userIds.Count > 0)
        {
            var users = await db.Queryable<SUser>()
                .LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new
                {
                    user.Id,
                    user.Account,
                    Name = info.Nickname ?? info.Name ?? user.Account
                })
                .ToListAsync();
            var userMap = users.ToDictionary(x => x.Id);
            foreach (var item in items)
            {
                if (!item.UserId.HasValue || !userMap.TryGetValue(item.UserId.Value, out var user)) continue;
                item.UserAccount = user.Account;
                item.UserName = user.Name;
            }
        }
        return new PageResult<OperationLogDto>(items, total.Value, input.PageIndex, input.PageSize);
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
