using Hui.Core.Identifiers;
using Hui.Core.Poll.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Poll;

public sealed class PollMaintenanceService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork) : IPollMaintenanceService, ITransientDependency
{
    public async Task RecountAsync(Guid pollId, Guid operatorUserId, string reason)
    {
        reason = NormalizeReason(reason);
        await unitOfWork.BeginAsync();
        try
        {
            var locked = await db.Ado.SqlQueryAsync<Guid>(
                "select id from poll where id = @pollId for update",
                new SugarParameter("@pollId", pollId));
            if (locked.Count == 0) throw new UserFriendlyException("投票不存在。");
            var poll = await db.Queryable<PollInfo>().Where(x => x.Id == pollId).FirstAsync();
            var beforeResultRevision = poll.ResultRevision;

            await db.Ado.ExecuteCommandAsync(
                "update poll_option set vote_count = 0, updated_at = @now where poll_id = @pollId",
                new SugarParameter("@now", DateTime.UtcNow),
                new SugarParameter("@pollId", pollId));

            await db.Ado.ExecuteCommandAsync(
                """
                update poll_option as option
                   set vote_count = aggregate.vote_count,
                       updated_at = @now
                  from (
                        select choice.option_id, count(*)::bigint as vote_count
                          from poll_ballot_choice choice
                          join poll_ballot ballot on ballot.id = choice.ballot_id
                         where ballot.poll_id = @pollId
                           and ballot.status = 'valid'
                         group by choice.option_id
                       ) aggregate
                 where option.poll_id = @pollId
                   and option.id = aggregate.option_id
                """,
                new SugarParameter("@now", DateTime.UtcNow),
                new SugarParameter("@pollId", pollId));

            await db.Ado.ExecuteCommandAsync(
                """
                update poll
                   set total_ballots = (
                           select count(*)::bigint
                             from poll_ballot
                            where poll_id = @pollId and status = 'valid'
                       ),
                       total_choices = (
                           select count(*)::bigint
                             from poll_ballot_choice choice
                             join poll_ballot ballot on ballot.id = choice.ballot_id
                            where ballot.poll_id = @pollId and ballot.status = 'valid'
                       ),
                       result_revision = result_revision + 1,
                       updated_at = @now
                 where id = @pollId
                """,
                new SugarParameter("@now", DateTime.UtcNow),
                new SugarParameter("@pollId", pollId));

            await db.Insertable(new PollGovernanceAudit
            {
                Id = IdGenerator.New(),
                PollId = pollId,
                Action = PollGovernanceActions.Recount,
                Reason = reason,
                OperatorUserId = operatorUserId,
                BeforeStatus = poll.Status,
                AfterStatus = poll.Status,
                BeforeResultRevision = beforeResultRevision,
                AfterResultRevision = beforeResultRevision + 1,
                CreatedAt = DateTime.UtcNow
            }).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static string NormalizeReason(string reason)
    {
        reason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason)) throw new UserFriendlyException("治理原因不能为空。");
        if (reason.Length > 500) throw new UserFriendlyException("治理原因不能超过 500 个字符。");
        return reason;
    }
}
