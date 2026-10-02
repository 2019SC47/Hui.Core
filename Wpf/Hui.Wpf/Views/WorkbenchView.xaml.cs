using System.Collections.ObjectModel;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class WorkflowTaskRow
{
    public Guid Id { get; init; }
    public Guid InstanceId { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CategoryText { get; init; } = string.Empty;
    public string StarterText { get; init; } = string.Empty;
    public string CurrentStep { get; init; } = string.Empty;
    public string TimeText { get; init; } = string.Empty;
    public string PriorityText { get; init; } = string.Empty;
    public Visibility PriorityVisibility { get; init; } = Visibility.Collapsed;
}

public sealed class MetaItem
{
    public string Label { get; init; } = string.Empty;
    public string Value { get; init; } = string.Empty;
}

public sealed class TimelineRow
{
    public string Description { get; init; } = string.Empty;
    public string OperatorText { get; init; } = string.Empty;
    public string TimeText { get; init; } = string.Empty;
    public string Comment { get; init; } = string.Empty;
    public Visibility CommentVisibility { get; init; } = Visibility.Collapsed;
    public Visibility LineVisibility { get; init; } = Visibility.Visible;
}

public partial class WorkbenchView : UserControl
{
    private const int PageSize = 50;

    private static readonly Dictionary<string, string> CategoryLabels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["oa.leave"] = "请假",
        ["oa.trip"] = "出差",
        ["oa.expense"] = "报销",
        ["oa.overtime"] = "加班",
        ["oa.seal"] = "用印",
        ["oa.supply"] = "用品申请",
        ["oa.certificate-loan"] = "证件借用",
        ["oa.asset-loan"] = "资产借用",
        ["oa.vehicle"] = "用车"
    };

    private static readonly Dictionary<string, string> InstanceStatusLabels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["running"] = "进行中",
        ["approved"] = "已通过",
        ["rejected"] = "已驳回",
        ["cancelled"] = "已撤销",
        ["terminated"] = "已终止"
    };

    private readonly WorkflowApiClient _workflow;
    private readonly AuthApiClient _auth;
    private readonly ObservableCollection<WorkflowTaskRow> _tasks = [];
    private readonly ObservableCollection<MetaItem> _meta = [];
    private readonly ObservableCollection<TimelineRow> _timeline = [];
    private WorkflowTaskRow? _active;
    private bool _acting;
    private bool _loaded;

    public WorkbenchView(WorkflowApiClient workflow, AuthApiClient auth)
    {
        _workflow = workflow;
        _auth = auth;
        InitializeComponent();
        TaskList.ItemsSource = _tasks;
        DetailMeta.ItemsSource = _meta;
        TimelineList.ItemsSource = _timeline;
        Loaded += async (_, _) =>
        {
            if (_loaded) return;
            _loaded = true;
            await LoadIdentityAsync();
            await LoadTasksAsync();
        };
    }

    private async Task LoadIdentityAsync()
    {
        try
        {
            var me = await _auth.GetMeAsync();
            IdentityText.Text = $"当前账号：{DisplayName(me.Name, me.Nickname, me.Account)}（{me.Account}）";
        }
        catch (Exception error) when (IsRequestError(error))
        {
            IdentityText.Text = string.Empty;
        }
    }

    private async Task LoadTasksAsync()
    {
        ListHint.Text = "加载中…";
        ListHint.Visibility = Visibility.Visible;
        try
        {
            var page = await _workflow.GetMyPendingAsync(1, PageSize);
            _tasks.Clear();
            foreach (var task in page.Items) _tasks.Add(ToRow(task));
            ListHeader.Text = $"待办事项（{page.TotalCount}）";
            if (_tasks.Count == 0)
            {
                ListHint.Text = "暂无待办";
                ListHint.Visibility = Visibility.Visible;
            }
            else
            {
                ListHint.Visibility = Visibility.Collapsed;
            }
            ClearDetail();
        }
        catch (Exception error) when (IsRequestError(error))
        {
            ListHeader.Text = "待办事项";
            ListHint.Text = error.Message;
            ListHint.Visibility = Visibility.Visible;
        }
    }

    private static WorkflowTaskRow ToRow(WorkflowTaskDto task)
    {
        var priority = PriorityLabel(task.Priority);
        return new WorkflowTaskRow
        {
            Id = task.Id,
            InstanceId = task.InstanceId,
            Title = string.IsNullOrWhiteSpace(task.Title) ? "（无标题）" : task.Title,
            CategoryText = CategoryLabel(task.Category),
            StarterText = $"发起人 {Fallback(task.StarterName)}",
            CurrentStep = Fallback(task.CurrentStep),
            TimeText = task.CreatedAt.ToString("yyyy-MM-dd HH:mm"),
            PriorityText = priority,
            PriorityVisibility = priority.Length == 0 ? Visibility.Collapsed : Visibility.Visible
        };
    }

    private async void TaskList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (TaskList.SelectedItem is not WorkflowTaskRow row)
        {
            ClearDetail();
            return;
        }
        await LoadDetailAsync(row);
    }

    private async Task LoadDetailAsync(WorkflowTaskRow row)
    {
        _active = row;
        ActionHint.Text = string.Empty;
        DetailHint.Text = "加载中…";
        DetailHint.Visibility = Visibility.Visible;
        DetailScroll.Visibility = Visibility.Collapsed;
        try
        {
            var instanceTask = _workflow.GetInstanceAsync(row.InstanceId);
            var timelineTask = _workflow.GetTimelineAsync(row.InstanceId);
            await Task.WhenAll(instanceTask, timelineTask);

            var instance = await instanceTask;
            DetailTitle.Text = string.IsNullOrWhiteSpace(instance.Title) ? row.Title : instance.Title;

            _meta.Clear();
            _meta.Add(new MetaItem { Label = "实例号", Value = Fallback(instance.InstanceNo) });
            _meta.Add(new MetaItem { Label = "发起人", Value = Fallback(instance.StarterName) });
            _meta.Add(new MetaItem { Label = "分类", Value = CategoryLabel(instance.BizType) });
            _meta.Add(new MetaItem { Label = "状态", Value = InstanceStatusLabel(instance.Status) });
            _meta.Add(new MetaItem { Label = "当前环节", Value = Fallback(row.CurrentStep) });
            _meta.Add(new MetaItem { Label = "提交时间", Value = instance.StartedAt.ToString("yyyy-MM-dd HH:mm") });

            var timeline = await timelineTask;
            _timeline.Clear();
            var ordered = timeline.OrderBy(item => item.Sequence).ToList();
            for (var index = 0; index < ordered.Count; index++)
            {
                var item = ordered[index];
                _timeline.Add(new TimelineRow
                {
                    Description = Fallback(item.Description),
                    OperatorText = Fallback(item.OperatorName, "系统"),
                    TimeText = item.OccurredAt.ToString("yyyy-MM-dd HH:mm"),
                    Comment = item.Comment ?? string.Empty,
                    CommentVisibility = string.IsNullOrWhiteSpace(item.Comment) ? Visibility.Collapsed : Visibility.Visible,
                    LineVisibility = index == ordered.Count - 1 ? Visibility.Collapsed : Visibility.Visible
                });
            }

            DetailHint.Visibility = Visibility.Collapsed;
            DetailScroll.Visibility = Visibility.Visible;
        }
        catch (Exception error) when (IsRequestError(error))
        {
            DetailHint.Text = error.Message;
            DetailHint.Visibility = Visibility.Visible;
            DetailScroll.Visibility = Visibility.Collapsed;
        }
    }

    private async void Approve_Click(object sender, RoutedEventArgs e)
    {
        if (_active is not { } row) return;
        if (MessageBox.Show($"通过「{row.Title}」？", "审批", MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        await HandleAsync(row, approve: true);
    }

    private async void Reject_Click(object sender, RoutedEventArgs e)
    {
        if (_active is not { } row) return;
        var comment = CommentBox.Text.Trim();
        if (comment.Length == 0)
        {
            ShowActionHint("驳回前请填写处理意见。", success: false);
            return;
        }
        if (MessageBox.Show($"驳回「{row.Title}」？", "审批", MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        await HandleAsync(row, approve: false);
    }

    private async Task HandleAsync(WorkflowTaskRow row, bool approve)
    {
        if (_acting) return;
        _acting = true;
        ApproveButton.IsEnabled = false;
        RejectButton.IsEnabled = false;
        ActionHint.Text = string.Empty;
        var comment = CommentBox.Text.Trim();
        try
        {
            if (approve)
            {
                await _workflow.ApproveAsync(row.Id, comment.Length == 0 ? null : comment);
            }
            else
            {
                await _workflow.RejectAsync(row.Id, comment);
            }
            _tasks.Remove(row);
            ListHeader.Text = $"待办事项（{Math.Max(0, _tasks.Count)}）";
            if (_tasks.Count == 0)
            {
                ListHint.Text = "暂无待办";
                ListHint.Visibility = Visibility.Visible;
            }
            ClearDetail();
            await LoadTasksAsync();
            ShowActionHint(approve ? "已通过，该待办已移出列表。" : "已驳回，该待办已移出列表。", success: true);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            ShowActionHint(error.Message, success: false);
        }
        finally
        {
            _acting = false;
            ApproveButton.IsEnabled = true;
            RejectButton.IsEnabled = true;
        }
    }

    private void ShowActionHint(string text, bool success)
    {
        ActionHint.Text = text;
        ActionHint.Foreground = (System.Windows.Media.Brush)FindResource(success ? "SuccessBrush" : "DangerBrush");
    }

    private void ClearDetail()
    {
        _active = null;
        _meta.Clear();
        _timeline.Clear();
        DetailTitle.Text = string.Empty;
        CommentBox.Text = string.Empty;
        ActionHint.Text = string.Empty;
        TaskList.SelectedItem = null;
        DetailScroll.Visibility = Visibility.Collapsed;
        DetailHint.Text = "选择左侧待办查看申请详情";
        DetailHint.Visibility = Visibility.Visible;
    }

    private async void Refresh_Click(object sender, RoutedEventArgs e) => await LoadTasksAsync();

    private static string CategoryLabel(string? category) =>
        category is not null && CategoryLabels.TryGetValue(category, out var label) ? label : Fallback(category);

    private static string InstanceStatusLabel(string? status) =>
        status is not null && InstanceStatusLabels.TryGetValue(status, out var label) ? label : Fallback(status);

    private static string PriorityLabel(string? priority) => priority?.ToLowerInvariant() switch
    {
        "urgent" => "紧急",
        "critical" => "特急",
        _ => string.Empty
    };

    private static string DisplayName(string? name, string? nickname, string account) =>
        !string.IsNullOrWhiteSpace(name) ? name!
        : !string.IsNullOrWhiteSpace(nickname) ? nickname!
        : account;

    private static string Fallback(string? value, string fallback = "—") =>
        string.IsNullOrWhiteSpace(value) ? fallback : value;

    private static bool IsRequestError(Exception error) =>
        error is InvalidOperationException or HttpRequestException or UnauthorizedAccessException;
}
