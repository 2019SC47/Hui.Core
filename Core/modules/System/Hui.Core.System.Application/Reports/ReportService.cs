using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Reports;

public sealed class ReportService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<Guid> CreateAsync(CreateReportInput input, Guid userId)
    {
        var targetType = input.TargetType.Trim().ToLowerInvariant();
        var reason = input.Reason.Trim();
        if (input.TargetId == Guid.Empty || string.IsNullOrWhiteSpace(targetType) || string.IsNullOrWhiteSpace(reason))
        {
            throw new UserFriendlyException("举报目标和原因不能为空。");
        }
        if (!ReportTargetTypes.All.Contains(targetType))
        {
            throw new UserFriendlyException("不支持的举报目标类型。");
        }

        var existing = await db.Queryable<SReport>().FirstAsync(x =>
            x.ReporterUserId == userId && x.TargetType == targetType && x.TargetId == input.TargetId && x.Status == ReportStatuses.Pending);
        if (existing != null)
        {
            return existing.Id;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SReport
        {
            Id = id,
            ReporterUserId = userId,
            TargetType = targetType,
            TargetId = input.TargetId,
            Reason = reason,
            Status = ReportStatuses.Pending,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task<PageResult<ReportDto>> GetListAsync(ReportQuery input)
    {
        var targetType = string.IsNullOrWhiteSpace(input.TargetType)
            ? null
            : input.TargetType.Trim().ToLowerInvariant();
        var query = db.Queryable<SReport>()
            .WhereIF(targetType != null, x => x.TargetType == targetType)
            .WhereIF(input.Status.HasValue, x => x.Status == input.Status)
            .WhereIF(input.ReporterUserId.HasValue, x => x.ReporterUserId == input.ReporterUserId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new ReportDto
            {
                Id = x.Id,
                ReporterUserId = x.ReporterUserId,
                TargetType = x.TargetType,
                TargetId = x.TargetId,
                Reason = x.Reason,
                Status = x.Status,
                Result = x.Result,
                HandledBy = x.HandledBy,
                HandledAt = x.HandledAt,
                CreatedAt = x.CreatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<ReportDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<PageResult<ReportDto>> GetMineAsync(ReportQuery input, Guid userId)
    {
        input.ReporterUserId = userId;
        return await GetListAsync(input);
    }

    public async Task HandleAsync(Guid id, HandleReportInput input, Guid userId)
    {
        if (input.Status != ReportStatuses.Resolved && input.Status != ReportStatuses.Rejected)
        {
            throw new UserFriendlyException("不支持的举报处理状态。");
        }

        var affected = await db.Updateable<SReport>()
            .SetColumns(x => new SReport
            {
                Status = input.Status,
                Result = string.IsNullOrWhiteSpace(input.Result) ? null : input.Result.Trim(),
                HandledBy = userId,
                HandledAt = DateTime.UtcNow
            })
            .Where(x => x.Id == id && x.Status == ReportStatuses.Pending)
            .ExecuteCommandAsync();
        if (affected == 0)
        {
            throw new UserFriendlyException("举报不存在或已处理。");
        }
    }
}
