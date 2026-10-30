using Hui.Wpf;
using Hui.Wpf.Views;
using Xunit;

namespace Hui.Wpf.Tests;

/// <summary>
/// 桌面端聊天断线补拉的游标语义，与 H5 / Web / Electron 的 chatSync 同口径。
/// </summary>
public class ChatSyncTests
{
    private static MessageRow Row(Guid id, long sequence, long changeSequence, bool recalled = false)
        => new() { Id = id, Sequence = sequence, ChangeSequence = changeSequence, IsRecalled = recalled };

    private static ChatMessageDto Dto(long sequence, long changeSequence)
        => new() { Id = Guid.NewGuid(), Sequence = sequence, ChangeSequence = changeSequence };

    [Fact]
    public void CursorIsMaxChangeSequenceNotLastRow()
    {
        var rows = new[]
        {
            Dto(1, 2),
            Dto(2, 3),
            // 撤回只抬高 changeSequence、不改 sequence，所以末条不一定最大
            Dto(3, 9),
            Dto(4, 5),
        };

        Assert.Equal(9, ChatSync.MaxChangeSequence(rows));
    }

    [Fact]
    public void EmptyTimelineHasNoCursor()
    {
        Assert.Equal(0, ChatSync.MaxChangeSequence(Array.Empty<ChatMessageDto>()));
    }

    [Fact]
    public void FirstPushNeverLooksLikeAGap()
    {
        var incoming = new ChatMessageDto { ChangeSequence = 42 };
        Assert.False(ChatSync.HasSequenceGap(0, incoming));
    }

    [Fact]
    public void ContiguousChangeIsNotAGap()
    {
        Assert.False(ChatSync.HasSequenceGap(5, new ChatMessageDto { ChangeSequence = 6 }));
        Assert.True(ChatSync.HasSequenceGap(5, new ChatMessageDto { ChangeSequence = 7 }));
    }

    [Fact]
    public void CursorOnlyMovesForward()
    {
        var behind = new ChatMessageSyncDto { NextChangeSequence = 8, NextSequence = 9 };
        Assert.Equal(10, ChatSync.AdvanceCursor(10, behind));

        var ahead = new ChatMessageSyncDto { NextChangeSequence = 12, NextSequence = 11 };
        Assert.Equal(12, ChatSync.AdvanceCursor(10, ahead));
    }

    [Fact]
    public void ContinueOnlyWhenServerHasMoreAndCursorAdvanced()
    {
        var more = new ChatMessageSyncDto { HasMore = true };
        Assert.True(ChatSync.ShouldContinueSync(10, 11, more));
        Assert.False(ChatSync.ShouldContinueSync(10, 10, more));
        Assert.False(ChatSync.ShouldContinueSync(10, 11, new ChatMessageSyncDto { HasMore = false }));
    }

    [Fact]
    public void MergeOverwritesRecalledRowAndSortsBySequence()
    {
        var recalled = Guid.NewGuid();
        var added = Guid.NewGuid();

        var current = new[] { Row(recalled, 1, 2) };
        var incoming = new[] { Row(recalled, 1, 7, recalled: true), Row(added, 2, 8) };

        var merged = ChatSync.Merge(current, incoming);

        Assert.Equal(2, merged.Count);
        Assert.Equal(new[] { 1L, 2L }, merged.Select(row => row.Sequence));
        Assert.True(merged[0].IsRecalled);
        Assert.Equal(7, merged[0].ChangeSequence);
    }

    [Fact]
    public void MergeWithoutIncomingKeepsTimeline()
    {
        var id = Guid.NewGuid();
        var current = new[] { Row(id, 1, 2) };

        var merged = ChatSync.Merge(current, []);

        Assert.Single(merged);
        Assert.Equal(id, merged[0].Id);
    }
}
