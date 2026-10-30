using Hui.Core;
using Hui.Core.OA.Entities;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA.Admin;

public sealed class OaVisitorAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<PageResult<OaVisitorAdminDto>> GetListAsync(Guid orgId, OaVisitorAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var executionStatus = input.ExecutionStatus?.Trim().ToUpperInvariant();
        RefAsync<int> total = 0;
        var rows = await db.Queryable<OaVisitorRequest, SEmployee>((request, host) =>
                new object[] { JoinType.Inner, request.HostEmployeeId == host.Id })
            .Where((request, host) => request.OrgId == orgId)
            .WhereIF(input.Status.HasValue, (request, host) => request.Status == input.Status)
            .WhereIF(!string.IsNullOrWhiteSpace(executionStatus), (request, host) => request.ExecutionStatus == executionStatus)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (request, host) =>
                request.RequestNo.Contains(keyword!) || request.VisitorName.Contains(keyword!) || host.Name.Contains(keyword!))
            .OrderBy((request, host) => request.CreatedAt, OrderByType.Desc)
            .Select((request, host) => new OaVisitorAdminDto
            {
                Id = request.Id,
                RequestNo = request.RequestNo,
                VisitorName = request.VisitorName,
                Contact = request.Contact,
                HostEmployeeId = request.HostEmployeeId,
                HostEmployeeName = host.Name,
                StartAt = request.StartAt,
                EndAt = request.EndAt,
                Purpose = request.Purpose,
                Status = request.Status,
                ExecutionStatus = request.ExecutionStatus,
                WorkflowInstanceId = request.WorkflowInstanceId,
                SubmittedAt = request.SubmittedAt,
                ApprovedAt = request.ApprovedAt,
                CanceledAt = request.CanceledAt,
                ArrivedAt = request.ArrivedAt,
                ArrivedByUserId = request.ArrivedByUserId,
                LeftAt = request.LeftAt,
                LeftByUserId = request.LeftByUserId,
                Revision = request.Revision,
                CreatedAt = request.CreatedAt,
                ApplicantUserId = request.ApplicantUserId,
                EmployeeId = request.EmployeeId,
                DepartmentId = request.DepartmentId
            }).ToPageListAsync(input.PageIndex, input.PageSize, total);
        var userIds = rows.SelectMany(x => new[] { x.ArrivedByUserId, x.LeftByUserId })
            .Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToArray();
        if (userIds.Length > 0)
        {
            var users = await db.Queryable<SUser>().LeftJoin<SUserInfo>((user, info) => user.Id == info.UserId)
                .Where((user, info) => userIds.Contains(user.Id))
                .Select((user, info) => new { user.Id, info.Name, info.Nickname, user.LoginName, user.Account }).ToListAsync();
            var names = users.ToDictionary(x => x.Id, x => UserDisplayNames.ForAdmin(x.Name, x.Nickname, x.LoginName, x.Account));
            foreach (var row in rows)
            {
                row.ArrivedByName = row.ArrivedByUserId.HasValue ? names.GetValueOrDefault(row.ArrivedByUserId.Value) : null;
                row.LeftByName = row.LeftByUserId.HasValue ? names.GetValueOrDefault(row.LeftByUserId.Value) : null;
            }
        }
        return new(rows, total.Value, input.PageIndex, input.PageSize);
    }

    public Task ArriveAsync(Guid orgId, Guid userId, Guid id, ConfirmOaVisitorVisitInput input) =>
        TransitAsync(orgId, userId, id, input, true);

    public Task LeaveAsync(Guid orgId, Guid userId, Guid id, ConfirmOaVisitorVisitInput input) =>
        TransitAsync(orgId, userId, id, input, false);

    private async Task TransitAsync(Guid orgId, Guid userId, Guid id, ConfirmOaVisitorVisitInput input, bool arrive)
    {
        if (input.CommandId == Guid.Empty) throw new UserFriendlyException(arrive ? "到访命令ID不能为空。" : "离开命令ID不能为空。");
        await unitOfWork.BeginAsync();
        try
        {
            var row = await db.Queryable<OaVisitorRequest>()
                .Where(x => x.Id == id && x.OrgId == orgId)
                .TranLock(DbLockType.Wait)
                .FirstAsync() ?? throw new UserFriendlyException("访客申请不存在。");

            if (arrive && row.ArriveCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (!arrive && row.LeaveCommandId == input.CommandId) { await unitOfWork.CommitAsync(); return; }
            if (row.Revision != input.ExpectedRevision)
                throw new UserFriendlyException("访客申请已被其他人修改，请刷新后重试。");
            if (row.Status != OaRequestStatuses.Approved)
                throw new UserFriendlyException("只有审批通过的访客申请才能办理到访或离开。");

            if (arrive)
            {
                if (row.ExecutionStatus != OaVisitorExecutionStatuses.Pending)
                    throw new UserFriendlyException("当前访客申请不能办理到访。");
                if (await db.Queryable<OaVisitorRequest>().AnyAsync(x =>
                        x.Id != id && x.OrgId == orgId && x.ArriveCommandId == input.CommandId))
                    throw new UserFriendlyException("到访命令ID已用于其他申请。");
                var now = DateTime.UtcNow;
                var changed = await db.Updateable<OaVisitorRequest>()
                    .SetColumns(x => new OaVisitorRequest
                    {
                        ExecutionStatus = OaVisitorExecutionStatuses.Arrived,
                        ArrivedAt = now,
                        ArrivedByUserId = userId,
                        ArriveCommandId = input.CommandId,
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision &&
                                x.Status == OaRequestStatuses.Approved &&
                                x.ExecutionStatus == OaVisitorExecutionStatuses.Pending)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("访客申请状态已变化，请刷新后重试。");
            }
            else
            {
                if (row.ExecutionStatus != OaVisitorExecutionStatuses.Arrived)
                    throw new UserFriendlyException("只有已到访记录才能办理离开。");
                if (await db.Queryable<OaVisitorRequest>().AnyAsync(x =>
                        x.Id != id && x.OrgId == orgId && x.LeaveCommandId == input.CommandId))
                    throw new UserFriendlyException("离开命令ID已用于其他申请。");
                var now = DateTime.UtcNow;
                var changed = await db.Updateable<OaVisitorRequest>()
                    .SetColumns(x => new OaVisitorRequest
                    {
                        ExecutionStatus = OaVisitorExecutionStatuses.Left,
                        LeftAt = now,
                        LeftByUserId = userId,
                        LeaveCommandId = input.CommandId,
                        Revision = x.Revision + 1,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id && x.OrgId == orgId && x.Revision == input.ExpectedRevision &&
                                x.Status == OaRequestStatuses.Approved &&
                                x.ExecutionStatus == OaVisitorExecutionStatuses.Arrived)
                    .ExecuteCommandAsync();
                if (changed != 1) throw new UserFriendlyException("访客申请状态已变化，请刷新后重试。");
            }

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
