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
    private readonly ObservableCollection<TransferItem> _transfers = [];
    private Guid? _currentParentId;
    private bool _loaded;

    public DiskView(DiskApiClient disk)
    {
        _disk = disk;
        InitializeComponent();
        EntryList.ItemsSource = _entries;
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

    private async Task LoadAsync(Guid? parentId)
    {
        _currentParentId = parentId;
        RefreshBreadcrumb();
        LoadingText.Visibility = Visibility.Visible;
        try
        {
            var entries = await _disk.GetEntriesAsync(parentId);
            _entries.Clear();
            foreach (var entry in entries
                .OrderByDescending(entry => IsFolder(entry.EntryType))
                .ThenBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase))
            {
                _entries.Add(ToRow(entry));
            }
            EmptyHint.Visibility = _entries.Count == 0 ? Visibility.Visible : Visibility.Collapsed;

            var usage = await _disk.GetUsageAsync();
            UsageBar.Value = usage.QuotaBytes > 0 ? Math.Min(100d, usage.TotalBytes * 100d / usage.QuotaBytes) : 0d;
            UsageText.Text = $"已用 {FormatSize(usage.TotalBytes)} / {FormatSize(usage.QuotaBytes)} · {usage.FileCount} 个文件";
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "网盘加载失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            LoadingText.Visibility = Visibility.Collapsed;
        }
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
        if (crumb.Index >= _path.Count - 1) return;
        _path.RemoveRange(crumb.Index + 1, _path.Count - crumb.Index - 1);
        await LoadAsync(crumb.Id);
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
        _path.Add(new CrumbRow { Id = row.Id, Name = row.Name });
        await LoadAsync(row.Id);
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
        if (string.IsNullOrWhiteSpace(name) || name == row.Name) return;
        try
        {
            await _disk.RenameEntryAsync(row.Id, name);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "重命名失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void DeleteEntry_Click(object sender, RoutedEventArgs e)
    {
        if (RowOf(sender) is not { } row) return;
        var tip = row.IsFolder
            ? $"将文件夹「{row.Name}」及其全部内容移入回收站？"
            : $"将「{row.Name}」移入回收站？";
        if (MessageBox.Show(tip, "删除", MessageBoxButton.OKCancel, MessageBoxImage.Question) != MessageBoxResult.OK) return;
        try
        {
            await _disk.DeleteEntryAsync(row.Id);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "删除失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void NewFolder_Click(object sender, RoutedEventArgs e)
    {
        var name = InputWindow.Prompt("新建文件夹", "文件夹名称");
        if (string.IsNullOrWhiteSpace(name)) return;
        try
        {
            await _disk.CreateFolderAsync(name, _currentParentId);
            await LoadAsync(_currentParentId);
        }
        catch (Exception error) when (IsRequestError(error))
        {
            MessageBox.Show(error.Message, "新建失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private async void Upload_Click(object sender, RoutedEventArgs e)
    {
        var dialog = new Microsoft.Win32.OpenFileDialog { Multiselect = true, Title = "选择要上传的文件" };
        if (dialog.ShowDialog() != true) return;
        var uploaded = false;
        foreach (var file in dialog.FileNames)
        {
            var item = Enqueue("上传", Path.GetFileName(file));
            if (item is null) continue;
            TransferPanel.Visibility = Visibility.Visible;
            await RunTransferAsync(item, (progress, token) => _disk.UploadFileAsync(file, _currentParentId, progress, token));
            if (item.Status == "已完成") uploaded = true;
        }
        if (uploaded) await LoadAsync(_currentParentId);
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

    private async void Refresh_Click(object sender, RoutedEventArgs e) => await LoadAsync(_currentParentId);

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
