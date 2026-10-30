using System.IO;
using System.Net.Http;
using System.Windows;
using System.Windows.Input;

using MessageBox = System.Windows.MessageBox;

namespace Hui.Wpf;

public partial class DiskMoveWindow : Window
{
    private readonly DiskApiClient _disk;
    private readonly Guid _entryId;
    private readonly Guid? _sourceParentId;
    private readonly List<(Guid? Id, string Name)> _path = [(null, "我的网盘")];
    private bool _busy;

    public Guid? TargetParentId { get; private set; }

    public DiskMoveWindow(DiskApiClient disk, Guid entryId, string entryName, Guid? sourceParentId)
    {
        InitializeComponent();
        _disk = disk;
        _entryId = entryId;
        _sourceParentId = sourceParentId;
        HeaderText.Text = $"将「{entryName}」移动到：";
        Loaded += async (_, _) => await LoadAsync();
    }

    private async Task LoadAsync()
    {
        if (_busy) return;
        _busy = true;

        var currentId = _path[^1].Id;
        PathText.Text = string.Join(" / ", _path.Select(item => item.Name));
        UpButton.IsEnabled = _path.Count > 1;

        var invalid = currentId == _sourceParentId || _path.Any(item => item.Id == _entryId);
        ConfirmButton.IsEnabled = !invalid;
        TipText.Visibility = invalid ? Visibility.Visible : Visibility.Collapsed;

        try
        {
            var list = await _disk.GetEntriesAsync(currentId);
            FolderList.ItemsSource = list.Where(item => item.EntryType == "folder").ToList();
        }
        catch (Exception error) when (IsRequestError(error))
        {
            FolderList.ItemsSource = null;
            MessageBox.Show(error.Message, "加载目录失败", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            _busy = false;
        }
    }

    private async void Up_Click(object sender, RoutedEventArgs e)
    {
        if (_busy || _path.Count <= 1) return;
        _path.RemoveAt(_path.Count - 1);
        await LoadAsync();
    }

    private async void FolderList_MouseDoubleClick(object sender, MouseButtonEventArgs e)
    {
        if (_busy || FolderList.SelectedItem is not DiskEntryDto folder) return;
        if (_path.Any(item => item.Id == folder.Id)) return;
        _path.Add((folder.Id, folder.Name));
        await LoadAsync();
    }

    private void Confirm_Click(object sender, RoutedEventArgs e)
    {
        TargetParentId = _path[^1].Id;
        DialogResult = true;
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;

    private static bool IsRequestError(Exception error) =>
        error is InvalidOperationException or HttpRequestException or IOException or UnauthorizedAccessException;
}
