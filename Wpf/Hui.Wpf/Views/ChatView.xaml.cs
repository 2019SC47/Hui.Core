using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using HorizontalAlignment = System.Windows.HorizontalAlignment;
using Application = System.Windows.Application;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class SessionRow
{
    public Guid Id { get; init; }
    public string DisplayName { get; init; } = string.Empty;
    public string LastMessageText { get; init; } = string.Empty;
    public int UnreadCount { get; init; }

    public string UnreadText => UnreadCount > 99 ? "99+" : UnreadCount.ToString();
    public Visibility UnreadVisibility => UnreadCount > 0 ? Visibility.Visible : Visibility.Collapsed;
}

public sealed record MessageRow
{
    public Guid Id { get; init; }
    public Guid SenderId { get; init; }
    public string SenderName { get; init; } = string.Empty;
    public string ContentText { get; init; } = string.Empty;
    public string CreatedAtText { get; init; } = string.Empty;
    public bool IsMine { get; init; }
    public bool IsRecalled { get; init; }
    public DateTime CreatedAt { get; init; }
    /// <summary>系统/撤回消息整行居中，无气泡。</summary>
    public bool IsCentered { get; init; }
    /// <summary>连续同一发送人的首条显示昵称、末条显示时间，分组由构建方计算。</summary>
    public bool ShowHeader { get; init; }
    public bool ShowTime { get; init; }
    public bool IsAiGenerated { get; init; }
    public string? AiModelCode { get; init; }
    public bool CanRetryAi { get; init; }

    public HorizontalAlignment BodyAlignment => IsMine ? HorizontalAlignment.Right : HorizontalAlignment.Left;
    public Visibility IsCenteredVisibility => IsCentered ? Visibility.Visible : Visibility.Collapsed;
    public Visibility IsBubbleVisibility => IsCentered ? Visibility.Collapsed : Visibility.Visible;
    public Visibility HeaderVisibility => ShowHeader ? Visibility.Visible : Visibility.Collapsed;
    public Visibility TimeVisibility => ShowTime ? Visibility.Visible : Visibility.Collapsed;
    public Visibility AiTagVisibility => IsAiGenerated ? Visibility.Visible : Visibility.Collapsed;
    public Visibility RetryVisibility => CanRetryAi ? Visibility.Visible : Visibility.Collapsed;
    public string AiTagText => string.IsNullOrWhiteSpace(AiModelCode) ? "AI 生成" : $"AI 生成 · {AiModelCode}";
}

public sealed class AiModelOption
{
    public string Code { get; init; } = string.Empty;
    public string RemoteModel { get; init; } = string.Empty;
    public bool IsAvailable { get; init; }
    public string? Reason { get; init; }
    public string DisplayText => IsAvailable ? Code : $"{Code}（不可用: {Reason ?? "未就绪"}）";
}

public partial class ChatView : UserControl
{
    private const int PageSize = 30;

    private readonly ChatApiClient _chat;
    private readonly ChatRealtimeService _realtime;
    private readonly SessionService _session;
    private readonly ObservableCollection<SessionRow> _sessions = [];
    private readonly ObservableCollection<MessageRow> _messages = [];
    private Guid _currentSessionId;
    private int _pageIndex;
    private bool _hasMore;
    private ChatAiStateDto? _currentAiState;
    private bool _isUpdatingAiModels;

    public ChatView(ChatApiClient chat, ChatRealtimeService realtime, SessionService session)
    {
        _chat = chat;
        _realtime = realtime;
        _session = session;
        InitializeComponent();
        SessionList.ItemsSource = _sessions;
        MessageList.ItemsSource = _messages;
        Loaded += async (_, _) => await ReloadSessionsAsync();
        _realtime.MessageCreated += OnRealtimeMessageCreated;
        _realtime.MessageRecalled += OnRealtimeMessageRecalled;
        Unloaded += (_, _) =>
        {
            _realtime.MessageCreated -= OnRealtimeMessageCreated;
            _realtime.MessageRecalled -= OnRealtimeMessageRecalled;
        };
    }

    private async Task ReloadSessionsAsync()
    {
        try
        {
            var sessions = await _chat.GetSessionsAsync();
            _sessions.Clear();
            foreach (var item in sessions.OrderByDescending(session => session.LastMessage?.CreatedAt ?? DateTime.MinValue))
            {
                _sessions.Add(new SessionRow
                {
                    Id = item.Id,
                    DisplayName = string.IsNullOrWhiteSpace(item.Name) ? TypeLabel(item.Type) : item.Name!,
                    LastMessageText = item.LastMessage is null
                        ? "（无消息）"
                        : $"{(item.LastMessage.SenderName ?? "有人")}：{MessagePreview(item.LastMessage)}",
                    UnreadCount = item.UnreadCount
                });
            }
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "会话加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private static string TypeLabel(string type) => type switch
    {
        "private" => "私聊",
        "group" => "群聊",
        "room" => "聊天室",
        _ => type
    };

    private static string MessagePreview(ChatMessageDto message) => message.MessageType switch
    {
        "image" => "[图片]",
        "file" => "[文件]",
        "voice" => "[语音]",
        "recalled" => "[已撤回]",
        _ => message.Content ?? string.Empty
    };

    private MessageRow BuildRow(ChatMessageDto message)
    {
        var recalled = message.MessageType == "recalled";
        var failedSourceId = _currentAiState?.ReplyState == "failed" ? _currentAiState.SourceMessageId : null;
        return new MessageRow
        {
            Id = message.Id,
            SenderId = message.SenderId,
            SenderName = message.SenderName ?? "成员",
            ContentText = MessagePreview(message),
            CreatedAt = message.CreatedAt,
            CreatedAtText = message.CreatedAt.ToString("HH:mm"),
            IsMine = message.SenderId == _session.UserId,
            IsRecalled = recalled,
            IsCentered = recalled,
            IsAiGenerated = message.IsAiGenerated,
            AiModelCode = message.AiModelCode,
            CanRetryAi = failedSourceId.HasValue && message.Id == failedSourceId.Value
        };
    }

    /// <summary>连续同一发送人的首条显示昵称、末条显示时间；间隔超过 5 分钟或 AI 属性改变按新分组。</summary>
    private void ApplyGrouping()
    {
        for (var i = 0; i < _messages.Count; i++)
        {
            var row = _messages[i];
            if (row.IsCentered) continue;
            var prev = i > 0 ? _messages[i - 1] : null;
            var next = i < _messages.Count - 1 ? _messages[i + 1] : null;
            var newGroupFromPrev = prev == null || prev.IsCentered || prev.SenderId != row.SenderId
                || prev.IsAiGenerated != row.IsAiGenerated
                || (row.CreatedAt - prev.CreatedAt).TotalMinutes > 5;
            var newGroupToNext = next == null || next.IsCentered || next.SenderId != row.SenderId
                || next.IsAiGenerated != row.IsAiGenerated
                || (next.CreatedAt - row.CreatedAt).TotalMinutes > 5;
            var updated = row with { ShowHeader = newGroupFromPrev, ShowTime = newGroupToNext };
            if (!updated.Equals(row)) _messages[i] = updated;
        }
    }

    private async void RefreshSessions_Click(object sender, RoutedEventArgs e) => await ReloadSessionsAsync();

    private async void SessionList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (SessionList.SelectedItem is not SessionRow row) return;
        await OpenSessionAsync(row.Id, row.DisplayName);
    }

    /// <summary>供其他页面（联系人等）跨页打开指定会话；会话列表未包含时以占位标题直接进入。</summary>
    public async Task OpenSessionByIdAsync(Guid sessionId)
    {
        await ReloadSessionsAsync();
        var row = _sessions.FirstOrDefault(item => item.Id == sessionId);
        if (row != null)
        {
            SessionList.SelectedItem = row;
            return;
        }
        await OpenSessionAsync(sessionId, "私聊");
    }

    private async Task OpenSessionAsync(Guid sessionId, string title)
    {
        _currentSessionId = sessionId;
        SessionTitle.Text = title;
        ChatHint.Text = _realtime.IsConnected ? "已连接实时通道" : "实时通道未连接，可点刷新手动更新";
        await RefreshAiStateAsync();
        await LoadMessagesAsync(reset: true);
        if (_realtime.IsConnected)
        {
            try { await _realtime.JoinSessionAsync(sessionId); }
            catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
            {
                ChatHint.Text = $"进入会话实时通道失败：{error.Message}";
            }
        }
    }

    private async Task LoadMessagesAsync(bool reset)
    {
        if (_currentSessionId == Guid.Empty) return;
        try
        {
            var page = await _chat.GetMessagesAsync(_currentSessionId, _pageIndex = reset ? 1 : _pageIndex + 1, PageSize);
            if (reset)
            {
                _messages.Clear();
            }
            // 服务端倒序返回；反转后旧消息插入头部，新消息保持在尾部
            foreach (var item in page.Items.AsEnumerable().Reverse())
            {
                _messages.Insert(0, BuildRow(item));
            }
            ApplyGrouping();
            _hasMore = _messages.Count < page.TotalCount;
            if (reset)
            {
                if (MessageList.Items.Count > 0) MessageList.ScrollIntoView(MessageList.Items[^1]);
                var last = page.Items.FirstOrDefault();
                if (last != null) await _chat.MarkReadAsync(_currentSessionId, last.Id);
            }
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "消息加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void LoadEarlier_Click(object sender, RoutedEventArgs e)
    {
        if (!_hasMore) return;
        await LoadMessagesAsync(reset: false);
    }

    private async void Send_Click(object sender, RoutedEventArgs e) => await SendAsync();

    private async void InputBox_KeyDown(object sender, System.Windows.Input.KeyEventArgs e)
    {
        if (e.Key == System.Windows.Input.Key.Enter) await SendAsync();
    }

    private async Task SendAsync()
    {
        var content = InputBox.Text.Trim();
        if (content.Length == 0 || _currentSessionId == Guid.Empty) return;
        try
        {
            var message = await _chat.SendTextAsync(_currentSessionId, content);
            InputBox.Clear();
            AppendMessage(BuildRow(message));
            await _chat.MarkReadAsync(_currentSessionId, message.Id);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "发送失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void AppendMessage(MessageRow row)
    {
        _messages.Add(row);
        ApplyGrouping();
        if (MessageList.Items.Count > 0) MessageList.ScrollIntoView(MessageList.Items[^1]);
    }

    private void OnRealtimeMessageCreated(ChatMessageDto message)
    {
        Dispatcher.Invoke(async () =>
        {
            if (message.SessionId != _currentSessionId)
            {
                await ReloadSessionsAsync();
                return;
            }
            AppendMessage(BuildRow(message));
            if (message.SenderId != _session.UserId)
            {
                try { await _chat.MarkReadAsync(_currentSessionId, message.Id); } catch { /* 已读失败不影响展示 */ }
            }
            if (message.IsAiGenerated || _currentAiState?.IsAi == true)
            {
                await RefreshAiStateAsync();
            }
        });
    }

    private void OnRealtimeMessageRecalled(ChatMessageDto message)
    {
        Dispatcher.Invoke(() =>
        {
            var row = _messages.FirstOrDefault(item => item.Id == message.Id);
            if (row != null)
            {
                _messages[_messages.IndexOf(row)] = row with { IsRecalled = true, IsCentered = true, ContentText = "[已撤回]" };
                ApplyGrouping();
            }
        });
    }

    private async void RecallMessage_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not MessageRow row) return;
        if (!row.IsMine && row.SenderId != _session.UserId) return;
        var confirm = MessageBox.Show("确认撤回这条消息？", "撤回", MessageBoxButton.YesNo, MessageBoxImage.Question);
        if (confirm != MessageBoxResult.Yes) return;
        try
        {
            var message = await _chat.RecallAsync(_currentSessionId, row.Id);
            var index = _messages.ToList().FindIndex(item => item.Id == row.Id);
            if (index >= 0)
            {
                _messages[index] = row with { IsRecalled = true, IsCentered = true, ContentText = "[已撤回]" };
                ApplyGrouping();
            }
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "撤回失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async Task RefreshAiStateAsync()
    {
        if (_currentSessionId == Guid.Empty)
        {
            _currentAiState = null;
            UpdateAiViews();
            return;
        }

        try
        {
            _currentAiState = await _chat.GetAiStateAsync(_currentSessionId);
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            _currentAiState = null;
        }
        UpdateAiViews();
        UpdateRetryStates();
    }

    private void UpdateAiViews()
    {
        var isAi = _currentAiState?.IsAi == true;
        AiSessionBadge.Visibility = isAi ? Visibility.Visible : Visibility.Collapsed;
        var hasModels = isAi && _currentAiState?.Models is { Count: > 0 };
        AiModelPanel.Visibility = hasModels ? Visibility.Visible : Visibility.Collapsed;

        _isUpdatingAiModels = true;
        try
        {
            if (hasModels && _currentAiState != null)
            {
                AiModelComboBox.ItemsSource = _currentAiState.Models.Select(m => new AiModelOption
                {
                    Code = m.Code,
                    RemoteModel = m.RemoteModel,
                    IsAvailable = m.Available == true,
                    Reason = m.Reason
                }).ToList();
                AiModelComboBox.SelectedValue = _currentAiState.ModelCode;
            }
            else
            {
                AiModelComboBox.ItemsSource = null;
            }
        }
        finally
        {
            _isUpdatingAiModels = false;
        }
    }

    private void UpdateRetryStates()
    {
        var failedSourceId = _currentAiState?.ReplyState == "failed" ? _currentAiState.SourceMessageId : null;
        for (var i = 0; i < _messages.Count; i++)
        {
            var row = _messages[i];
            var canRetry = failedSourceId.HasValue && row.Id == failedSourceId.Value;
            if (row.CanRetryAi != canRetry)
            {
                _messages[i] = row with { CanRetryAi = canRetry };
            }
        }
    }

    private async void AiModelComboBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_isUpdatingAiModels) return;
        if (AiModelComboBox.SelectedItem is not AiModelOption selected) return;
        if (_currentSessionId == Guid.Empty || _currentAiState == null) return;

        if (!selected.IsAvailable)
        {
            MessageBox.Show($"模型 {selected.Code} 当前不可用：{selected.Reason ?? "未就绪"}", "模型不可用", MessageBoxButton.OK, MessageBoxImage.Warning);
            _isUpdatingAiModels = true;
            try
            {
                AiModelComboBox.SelectedValue = _currentAiState.ModelCode;
            }
            finally
            {
                _isUpdatingAiModels = false;
            }
            return;
        }

        if (selected.Code == _currentAiState.ModelCode) return;

        try
        {
            await _chat.SetAiModelAsync(_currentSessionId, selected.Code);
            await RefreshAiStateAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "模型切换失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            _isUpdatingAiModels = true;
            try
            {
                AiModelComboBox.SelectedValue = _currentAiState.ModelCode;
            }
            finally
            {
                _isUpdatingAiModels = false;
            }
        }
    }

    private async void RetryAiReply_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as FrameworkElement)?.DataContext is not MessageRow row) return;
        if (_currentSessionId == Guid.Empty) return;
        try
        {
            await _chat.RetryAiReplyAsync(_currentSessionId, row.Id);
            await RefreshAiStateAsync();
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException)
        {
            MessageBox.Show(error.Message, "重新生成失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }
}
