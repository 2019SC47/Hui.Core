using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Auth;

public sealed class LoginLogService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<LoginLogDto>> GetListAsync(LoginLogQuery input)
    {
        var query = db.Queryable<SLoginLog>()
            .WhereIF(input.UserId.HasValue, x => x.UserId == input.UserId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Account), x => x.Account.Contains(input.Account!))
            .WhereIF(!string.IsNullOrWhiteSpace(input.Platform), x => x.Platform == input.Platform)
            .WhereIF(input.Success.HasValue, x => x.Success == input.Success)
            .WhereIF(input.StartAt.HasValue, x => x.CreatedAt >= input.StartAt)
            .WhereIF(input.EndAt.HasValue, x => x.CreatedAt <= input.EndAt)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new LoginLogDto
            {
                Id = x.Id,
                UserId = x.UserId,
                Account = x.Account,
                Platform = x.Platform,
                Success = x.Success,
                FailureReason = x.FailureReason,
                Ip = x.Ip,
                UserAgent = x.UserAgent,
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<LoginLogDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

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
