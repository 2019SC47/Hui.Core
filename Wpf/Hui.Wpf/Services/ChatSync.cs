using Hui.Wpf.Views;

namespace Hui.Wpf;

/// <summary>
/// 聊天断线补拉的纯逻辑，与 H5 / Electron / Web 的 utils/chatSync 同口径：按 changeSequence 拉，按 sequence 排。
/// </summary>
public static class ChatSync
{
    /// <summary>Core ChatMessageSyncQuery.Limit 的合法区间是 1-100。</summary>
    public const int Limit = 100;

    /// <summary>单次补拉最多翻页数，避免服务端持续高产时界面一直拉历史。</summary>
    public const int MaxRounds = 10;

    /// <summary>
    /// 时间线里最大的 changeSequence 即补拉游标。不能取末条消息：
    /// 撤回会把旧那条的 changeSequence 改写成当前值，末条不一定最大。
    /// </summary>
    public static long MaxChangeSequence(IEnumerable<ChatMessageDto> rows)
    {
        long max = 0;
        foreach (var row in rows)
        {
            max = Math.Max(max, row.ChangeSequence);
        }
        return max;
    }

    /// <summary>
    /// 实时推送是否跳号：来者与游标之间还夹着没见过的变更。
    /// 游标为 0 时不判空洞，否则会为了第一条推送补拉整个会话历史。
    /// </summary>
    public static bool HasSequenceGap(long cursor, ChatMessageDto incoming)
        => cursor > 0 && incoming.ChangeSequence > cursor + 1;

    /// <summary>游标只前进：补拉为空时服务端原样回游标，这里再兜一次。</summary>
    public static long AdvanceCursor(long cursor, ChatMessageSyncDto result)
        => Math.Max(cursor, Math.Max(result.NextChangeSequence, result.NextSequence));

    /// <summary>本轮补拉后是否继续翻页：服务端说还有更多，且新游标确实前进了才继续。</summary>
    public static bool ShouldContinueSync(long before, long after, ChatMessageSyncDto result)
        => result.HasMore && after > before;

    /// <summary>
    /// 合并补拉结果与当前时间线：同 id 以补拉结果覆盖（撤回后的那条要换成新状态），新 id 入列。
    /// 补拉按 changeSequence 返回、界面时间线按 sequence 升序，不能直接追加。
    /// </summary>
    public static IReadOnlyList<MessageRow> Merge(IReadOnlyList<MessageRow> rows, IReadOnlyList<MessageRow> incoming)
        => rows.Concat(incoming)
            .GroupBy(row => row.Id)
            .Select(group => group.Last())
            .OrderBy(row => row.Sequence)
            .ToList();
}
