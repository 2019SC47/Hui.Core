using System.Collections.ObjectModel;
using System.ComponentModel;
using System.IO;
using System.Net.Http;
using System.Windows;
using System.Windows.Controls;

using MessageBox = System.Windows.MessageBox;
using UserControl = System.Windows.Controls.UserControl;

namespace Hui.Wpf.Views;

public sealed class CrumbRow
{
    public Guid? Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public int Index { get; init; }
    public Visibility SeparatorVisibility { get; init; } = Visibility.Visible;
}

public sealed class DiskEntryRow
{
    public Guid Id { get; init; }
    public bool IsFolder { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Glyph { get; init; } = string.Empty;
    public string SizeText { get; init; } = string.Empty;
    public string TimeText { get; init; } = string.Empty;
    public Visibility FileVisibility => IsFolder ? Visibility.Collapsed : Visibility.Visible;
    public Visibility FolderVisibility => IsFolder ? Visibility.Visible : Visibility.Collapsed;
}

public sealed class DiskRecycleRow
{
    public Guid Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Glyph { get; init; } = string.Empty;
    public string SizeText { get; init; } = string.Empty;
    public string TimeText { get; init; } = string.Empty;
}

public sealed class DiskShareRow
{
    public Guid Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Glyph { get; init; } = string.Empty;
    public string Url { get; init; } = string.Empty;
    public string MetaText { get; init; } = string.Empty;
    public Visibility ExpiredVisibility { get; init; } = Visibility.Collapsed;
}

/// <summary>单条传输：进度/状态可变更，故实现属性通知。</summary>
public sealed class TransferItem : INotifyPropertyChanged
{
    private double _progress;
    private string _status = "等待中";
    private string? _error;
    private bool _canCancel;

    public string Direction { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    internal CancellationTokenSource Cancellation { get; } = new();

    public bool IsRunning => _canCancel;

    public double Progress
    {
        get => _progress;
        set => Set(ref _progress, value, nameof(Progress));
    }

    public string Status
    {
        get => _status;
        set => Set(ref _status, value, nameof(Status));
    }

    public string? Error
    {
        get => _error;
        set => Set(ref _error, value, nameof(Error));
    }

    public bool CanCancel
    {
        get => _canCancel;
        set
        {
            if (Set(ref _canCancel, value, nameof(CanCancel))) Raise(nameof(CancelVisibility));
        }
    }

    public Visibility CancelVisibility => _canCancel ? Visibility.Visible : Visibility.Collapsed;

    public void Cancel() => Cancellation.Cancel();

    public event PropertyChangedEventHandler? PropertyChanged;

    private bool Set<T>(ref T field, T value, string name)
    {
        if (EqualityComparer<T>.Default.Equals(field, value)) return false;
        field = value;
        Raise(name);
        return true;
    }

    private void Raise(string name) => PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
}

public partial class DiskView : UserControl
{
    private const string FolderType = "folder";

    private readonly DiskApiClient _disk;
    private readonly List<CrumbRow> _path = [new CrumbRow { Name = "我的网盘" }];
    private readonly ObservableCollection<CrumbRow> _crumbs = [];
    private readonly ObservableCollection<DiskEntryRow> _entries = [];
    private readonly ObservableCollection<DiskRecycleRow> _recycleEntries = [];
    private readonly ObservableCollection<DiskShareRow> _shares = [];
    private readonly ObservableCollection<TransferItem> _transfers = [];
    private Guid? _currentParentId;
    private bool _loaded;
    private bool _busy;
    private bool _navigating;
    private int _loadVersion;
    private DiskViewMode _mode = DiskViewMode.Files;

    // 回收站与分享是分页接口，桌面端此前只拉第一页，超过 20 条的对象无法恢复或撤销
    private const int PageSize = 20;
    private int _recyclePage = 1;
    private int _recyclePageCount = 1;
    private int _sharePage = 1;
    private int _sharePageCount = 1;

    private enum DiskViewMode
    {
        Files,
        Recycle,
        Shares
    }

    public DiskView(DiskApiClient disk)
    {
        _disk = disk;
        InitializeComponent();
        EntryList.ItemsSource = _entries;
        RecycleList.ItemsSource = _recycleEntries;
        ShareList.ItemsSource = _shares;
        Breadcrumb.ItemsSource = _crumbs;
        TransferList.ItemsSource = _transfers;
        RefreshBreadcrumb();
        UpdateTransferHeader();
        Loaded += async (_, _) =>
        {
            if (_loaded) return;
            _loaded = true;
            await LoadAsync(null);
        };
    }

    private void ShowMode(DiskViewMode mode)
    {
        _mode = mode;
        var filesVisible = mode == DiskViewMode.Files ? Visibility.Visible : Visibility.Collapsed;
        UploadButton.Visibility = filesVisible;
        NewFolderButton.Visibility = filesVisible;
        Breadcrumb.Visibility = filesVisible;
        UsagePanel.Visibility = filesVisible;
        EntryList.Visibility = filesVisible;
        BackToFilesButton.Visibility = mode == DiskViewMode.Files ? Visibility.Collapsed : Visibility.Visible;
        EmptyRecycleButton.Visibility = mode == DiskViewMode.Recycle ? Visibility.Visible : Visibility.Collapsed;
        RecycleList.Visibility = mode == DiskViewMode.Recycle ? Visibility.Visible : Visibility.Collapsed;
        ShareList.Visibility = mode == DiskViewMode.Shares ? Visibility.Visible : Visibility.Collapsed;
        RecyclePager.Visibility = mode == DiskViewMode.Recycle ? Visibility.Visible : Visibility.Collapsed;
        SharePager.Visibility = mode == DiskViewMode.Shares ? Visibility.Visible : Visibility.Collapsed;
        EmptyHint.Visibility = Visibility.Collapsed;
        RecycleEmptyHint.Visibility = Visibility.Collapsed;
        ShareEmptyHint.Visibility = Visibility.Collapsed;
    }

    private async Task LoadAsync(Guid? parentId)
    {
        var version = ++_loadVersion;
        _currentParentId = parentId;
        RefreshBreadcrumb();
        LoadingText.Visibility = Visibility.Visible;
        try
        {
            var entries = await _disk.GetEntriesAsync(parentId);
            if (version != _loadVersion) return;
            _entries.Clear();
            foreach (var entry in entries
                .OrderByDescending(entry => IsFolder(entry.EntryType))
                .ThenBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase))
            {
                _entries.Add(ToRow(entry));
            }
            EmptyHint.Visibility = _entries.Count == 0 ? Visibility.Visible : Visibility.Collapsed;

            var usage = await _disk.GetUsageAsync();
            if (version != _loadVersion) return;
            UsageBar.Value = usage.QuotaBytes > 0 ? Math.Min(100d, usage.TotalBytes * 100d / usage.QuotaBytes) : 0d;
            UsageText.Text = $"已用 {FormatSize(usage.TotalBytes)} / {FormatSize(usage.QuotaBytes)} · {usage.FileCount} 个文件";
        }
        catch (Exception error) when (IsRequestError(error))
        {
            if (version == _loadVersion)
            {
                MessageBox.Show(error.Message, "网盘加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }
        finally
        {
            if (version == _loadVersion) LoadingText.Visibility = Visibility.Collapsed;
        }
    }

    private async Task LoadRecycleAsync(int page = 1)
    {
        var version = ++_loadVersion;
        LoadingText.Visibility = Visibility.Visible;
        try
        {
            var result = await _disk.GetRecycleBinPageAsync(Math.Max(page, 1), PageSize);
            if (version != _loadVersion) return;
            var pageCount = PageCountOf(result.TotalCount);
            if (page > pageCount && pageCount != page)
            {
                await LoadRecycleAsync(pageCount);
                return;
            }
            _recyclePage = Math.Max(page, 1);
            _recyclePageCount = pageCount;
            _recycleEntries.Clear();
            foreach (var entry in result.Items)
            {
                var folder = IsFolder(entry.EntryType);
                _recycleEntries.Add(new DiskRecycleRow
                {
                    Id = entry.Id,
                    Name = entry.Name,
                    Glyph = folder ? "\uE8B7" : "\uE8A5",
                    SizeText = folder ? "—" : FormatSize(entry.FileSize ?? 0),
                    TimeText = (entry.DeletedAt ?? entry.CreatedAt).ToString("yyyy-MM-dd HH:mm")
                });
            }
            RecycleEmptyHint.Visibility = _recycleEntries.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            UpdateRecyclePager();
        }
        catch (Exception error) when (IsRequestError(error))
        {
            if (version == _loadVersion)
            {
                MessageBox.Show(error.Message, "回收站加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }
        finally
        {
            if (version == _loadVersion) LoadingText.Visibility = Visibility.Collapsed;
        }
    }

    private async Task LoadSharesAsync(int page = 1)
    {
        var version = ++_loadVersion;
        LoadingText.Visibility = Visibility.Visible;
        try
        {
            var result = await _disk.GetSharesPageAsync(Math.Max(page, 1), PageSize);
            if (version != _loadVersion) return;
            var pageCount = PageCountOf(result.TotalCount);
            if (page > pageCount && pageCount != page)
            {
                await LoadSharesAsync(pageCount);
                return;
            }
            _sharePage = Math.Max(page, 1);
            _sharePageCount = pageCount;
            _shares.Clear();
            foreach (var share in result.Items)
            {
                var expired = share.ExpiresAt.HasValue && share.ExpiresAt.Value <= DateTime.Now;
                _shares.Add(new DiskShareRow
                {
                    Id = share.Id,
                    Name = share.EntryName,
                    Glyph = IsFolder(share.EntryType) ? "\uE8B7" : "\uE8A5",
                    Url = share.ShareUrl,
                    MetaText = $"访问 {share.AccessCount} 次 · {(share.ExpiresAt.HasValue
                        ? $"有效期至 {share.ExpiresAt.Value:yyyy-MM-dd HH:mm}"
                        : "永久有效")}",
                    ExpiredVisibility = expired ? Visibility.Visible : Visibility.Collapsed
                });
            }
            ShareEmptyHint.Visibility = _shares.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
            UpdateSharePager();
        }
        catch (Exception error) when (IsRequestError(error))
        {
            if (version == _loadVersion)
            {
                MessageBox.Show(error.Message, "分享列表加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }
        finally
        {
            if (version == _loadVersion) LoadingText.Visibility = Visibility.Collapsed;
        }
    }

    private static int PageCountOf(int totalCount) =>
        Math.Max(1, (int)Math.Ceiling(totalCount / (double)PageSize));

    private void UpdateRecyclePager()
    {
        RecyclePageText.Text = $"第 {_recyclePage} / {_recyclePageCount} 页";
        RecyclePrevButton.IsEnabled = _recyclePage > 1;
        RecycleNextButton.IsEnabled = _recyclePage < _recyclePageCount;
    }

    private void UpdateSharePager()
    {
        SharePageText.Text = $"第 {_sharePage} / {_sharePageCount} 页";
        SharePrevButton.IsEnabled = _sharePage > 1;
        ShareNextButton.IsEnabled = _sharePage < _sharePageCount;
    }

    private static DiskEntryRow ToRow(DiskEntryDto entry)
    {
        var folder = IsFolder(entry.EntryType);
        return new DiskEntryRow
        {
            Id = entry.Id,
            IsFolder = folder,
            Name = entry.Name,
            Glyph = folder ? "\uE8B7" : "\uE8A5",
            SizeText = folder ? "—" : FormatSize(entry.FileSize ?? 0),
            TimeText = (entry.UpdatedAt ?? entry.CreatedAt).ToString("yyyy-MM-dd HH:mm")
        };
    }

    private static bool IsFolder(string entryType) =>
        string.Equals(entryType, FolderType, StringComparison.OrdinalIgnoreCase);

    private static bool IsRequestError(Exception error) =>
        error is InvalidOperationException or HttpRequestException or IOException or UnauthorizedAccessException;

    private static string FormatSize(long bytes)
    {
        string[] units = ["B", "KB", "MB", "GB", "TB"];
        double value = bytes;
        var unit = 0;
        while (value >= 1024 && unit < units.Length - 1)
        {
            value /= 1024;
            unit++;
        }
        return unit == 0 ? $"{bytes} B" : $"{value:0.##} {units[unit]}";
    }

    private void RefreshBreadcrumb()
    {
        _crumbs.Clear();
        for (var index = 0; index < _path.Count; index++)
        {
            _crumbs.Add(new CrumbRow
            {
                Id = _path[index].Id,
                Name = _path[index].Name,
                Index = index,
                SeparatorVisibility = index == 0 ? Visibility.Collapsed : Visibility.Visible
            });
        }
    }

    private async void Crumb_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not CrumbRow crumb) return;
        if (crumb.Index >= _path.Count - 1 || _navigating) return;
        _navigating = true;
        try
        {
            _path.RemoveRange(crumb.Index + 1, _path.Count - crumb.Index - 1);
            await LoadAsync(crumb.Id);
        }
        finally
        {
            _navigating = false;
        }
    }

    private async void EntryList_MouseDoubleClick(object sender, System.Windows.Input.MouseButtonEventArgs e)
    {
        var container = ItemsControl.ContainerFromElement(EntryList, e.OriginalSource as DependencyObject) as ListBoxItem;
        if (container?.DataContext is not DiskEntryRow row) return;
        if (row.IsFolder)
        {
            await EnterFolderAsync(row);
        }
        else
        {
            await DownloadAsync(row);
        }
    }

    private async Task EnterFolderAsync(DiskEntryRow row)
    {
        if (_navigating) return;
        _navigating = true;
        try
        {
            _path.Add(new CrumbRow { Id = row.Id, Name = row.Name });
            await LoadAsync(row.Id);
        }
        finally
        {
            _navigating = false;
        }
    }

    private static DiskEntryRow? RowOf(object sender) =>
        (sender as System.Windows.Controls.MenuItem)?.DataContext as DiskEntryRow;

    private async void OpenEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { IsFolder: true } row) return;
        await EnterFolderAsync(row);
    }

    private async void DownloadEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { IsFolder: false } row) return;
        await DownloadAsync(row);
    }

    private async void RenameEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { } row) return;
        var name = InputWindow.Prompt("重命名", "新名称", row.Name);
        if (string.IsNullOrWhiteSpace(name) || name == row.Name || _busy) return;
        _busy = true;
        try
        {
            await _disk.RenameEntryAsync(row.Id, name);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "重命名失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void MoveEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { } row || _busy) return;
        var dialog = new DiskMoveWindow(_disk, row.Id, row.Name, _currentParentId) { Owner = Window.GetWindow(this) };
        if (dialog.ShowDialog() != true) return;
        _busy = true;
        try
        {
            await _disk.MoveEntryAsync(row.Id, dialog.TargetParentId);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "移动失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void DeleteEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { } row) return;
        var tip = row.IsFolder
            ? $"将文件夹「{row.Name}」及其全部内容移入回收站？"
            : $"将「{row.Name}」移入回收站？";
        if (MessageBox.Show(tip, "删除", MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        if (_busy) return;
        _busy = true;
        try
        {
            await _disk.DeleteEntryAsync(row.Id);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "删除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void NewFolder_Click(object sender, RoutedEventArgs e)
    {
        var name = InputWindow.Prompt("新建文件夹", "文件夹名称");
        if (string.IsNullOrWhiteSpace(name) || _busy) return;
        _busy = true;
        try
        {
            await _disk.CreateFolderAsync(name, _currentParentId);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "新建失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void Upload_Click(object sender, RoutedEventArgs e)
    {
        var dialog = new Microsoft.Win32.OpenFileDialog { Multiselect = true, Title = "选择要上传的文件" };
        if (dialog.ShowDialog() != true || _busy) return;
        _busy = true;
        try
        {
            var parentId = _currentParentId;
            var uploaded = false;
            foreach (var file in dialog.FileNames)
            {
                var item = Enqueue("上传", Path.GetFileName(file));
                if (item is null) continue;
                TransferPanel.Visibility = Visibility.Visible;
                await RunTransferAsync(item, (progress, token) => _disk.UploadFileAsync(file, parentId, progress, token));
                if (item.Status == "已完成") uploaded = true;
            }
            if (uploaded) await LoadAsync(parentId);
        }
        finally
        {
            _busy = false;
        }
    }

    private async Task DownloadAsync(DiskEntryRow row)
    {
        var dialog = new Microsoft.Win32.SaveFileDialog
        {
            FileName = row.Name,
            Title = "保存到本地",
            OverwritePrompt = true
        };
        if (dialog.ShowDialog() != true) return;
        var item = Enqueue("下载", row.Name);
        if (item is null) return;
        TransferPanel.Visibility = Visibility.Visible;
        await RunTransferAsync(item, (progress, token) => _disk.DownloadFileAsync(row.Id, dialog.FileName, progress, token));
    }

    private async void Refresh_Click(object sender, RoutedEventArgs e)
    {
        switch (_mode)
        {
            case DiskViewMode.Recycle:
                await LoadRecycleAsync(_recyclePage);
                break;
            case DiskViewMode.Shares:
                await LoadSharesAsync(_sharePage);
                break;
            default:
                await LoadAsync(_currentParentId);
                break;
        }
    }

    private async void ShowRecycle_Click(object sender, RoutedEventArgs e)
    {
        ShowMode(DiskViewMode.Recycle);
        await LoadRecycleAsync(1);
    }

    private async void ShowShares_Click(object sender, RoutedEventArgs e)
    {
        ShowMode(DiskViewMode.Shares);
        await LoadSharesAsync(1);
    }

    private async void RecyclePrev_Click(object sender, RoutedEventArgs e)
    {
        if (_recyclePage <= 1) return;
        await LoadRecycleAsync(_recyclePage - 1);
    }

    private async void RecycleNext_Click(object sender, RoutedEventArgs e)
    {
        if (_recyclePage >= _recyclePageCount) return;
        await LoadRecycleAsync(_recyclePage + 1);
    }

    private async void SharePrev_Click(object sender, RoutedEventArgs e)
    {
        if (_sharePage <= 1) return;
        await LoadSharesAsync(_sharePage - 1);
    }

    private async void ShareNext_Click(object sender, RoutedEventArgs e)
    {
        if (_sharePage >= _sharePageCount) return;
        await LoadSharesAsync(_sharePage + 1);
    }

    private async void BackToFiles_Click(object sender, RoutedEventArgs e)
    {
        ShowMode(DiskViewMode.Files);
        await LoadAsync(_currentParentId);
    }

    private async void RestoreRecycle_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not DiskRecycleRow row || _busy) return;
        _busy = true;
        try
        {
            await _disk.RestoreAsync(row.Id);
            await LoadRecycleAsync(_recyclePage);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "恢复失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void DeleteRecycle_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not DiskRecycleRow row) return;
        if (MessageBox.Show($"将永久删除「{row.Name}」，此操作不可恢复。", "彻底删除",
                MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        if (_busy) return;
        _busy = true;
        try
        {
            await _disk.PermanentlyDeleteAsync(row.Id);
            await LoadRecycleAsync(_recyclePage);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "删除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void EmptyRecycle_Click(object sender, RoutedEventArgs e)
    {
        if (MessageBox.Show("将永久删除回收站中的全部内容，此操作不可恢复。", "清空回收站",
                MessageBoxButton.OKCancel, MessageBoxImage.Warning) != MessageBoxResult.OK) return;
        if (_busy) return;
        _busy = true;
        try
        {
            await _disk.EmptyRecycleBinAsync();
            await LoadRecycleAsync(1);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "清空失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private void CopyShareLink_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not DiskShareRow row) return;
        System.Windows.Clipboard.SetText(row.Url);
        MessageBox.Show("分享链接已复制到剪贴板。", "复制链接", MessageBoxButton.OK, MessageBoxImage.Information);
    }

    private async void RevokeShare_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is not DiskShareRow row) return;
        if (MessageBox.Show($"撤销「{row.Name}」的分享？撤销后链接立即失效。", "撤销分享",
                MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        if (_busy) return;
        _busy = true;
        try
        {
            await _disk.RevokeShareAsync(row.Id);
            await LoadSharesAsync(_sharePage);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "撤销失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private TransferItem? Enqueue(string direction, string fileName)
    {
        if (_transfers.Any(item => item.IsRunning && item.Direction == direction && item.FileName == fileName))
        {
            MessageBox.Show($"「{fileName}」正在{direction}中。", "重复传输", MessageBoxButton.OK, MessageBoxImage.Information);
            return null;
        }
        var transfer = new TransferItem { Direction = direction, FileName = fileName };
        _transfers.Insert(0, transfer);
        UpdateTransferHeader();
        return transfer;
    }

    private static async Task RunTransferAsync(TransferItem item, Func<IProgress<double>, CancellationToken, Task> work)
    {
        item.Status = $"{item.Direction}中 0%";
        item.CanCancel = true;
        var progress = new Progress<double>(value =>
        {
            item.Progress = Math.Round(value * 100, 1);
            item.Status = $"{item.Direction}中 {item.Progress:0}%";
        });
        try
        {
            await work(progress, item.Cancellation.Token);
            item.Progress = 100;
            item.Status = "已完成";
        }
        catch (OperationCanceledException)
        {
            item.Status = "已取消";
        }
        catch (Exception error) when (error is InvalidOperationException or HttpRequestException or IOException or UnauthorizedAccessException)
        {
            item.Status = "失败";
            item.Error = error.Message;
        }
        finally
        {
            item.CanCancel = false;
        }
    }

    private void ToggleTransfers_Click(object sender, RoutedEventArgs e) =>
        TransferPanel.Visibility = TransferPanel.Visibility == Visibility.Visible
            ? Visibility.Collapsed
            : Visibility.Visible;

    private void CancelTransfer_Click(object sender, RoutedEventArgs e)
    {
        if ((sender as System.Windows.Controls.Button)?.DataContext is TransferItem item) item.Cancel();
    }

    private void ClearFinished_Click(object sender, RoutedEventArgs e)
    {
        foreach (var item in _transfers.Where(item => !item.IsRunning).ToList()) _transfers.Remove(item);
        UpdateTransferHeader();
    }

    private void UpdateTransferHeader()
    {
        TransferToggle.Content = $"传输列表 {_transfers.Count}";
        TransferHeader.Text = $"传输列表（{_transfers.Count}）";
    }
}
