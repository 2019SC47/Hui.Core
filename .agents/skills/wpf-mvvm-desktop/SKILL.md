---
name: wpf-mvvm-desktop
description: Modern WPF and desktop client application development skill for C# and .NET. Covers CommunityToolkit.Mvvm patterns, source generators, XAML resource dictionaries, dark/light theme switching, async UI dispatching, and list virtualization. Use when designing, refactoring, or building WPF desktop applications or industrial control clients.
---

# Modern WPF & Desktop MVVM Architecture Skill (现代化桌面客户端规范)

针对 C# .NET 现代化 WPF 桌面端应用（`Static/Wpf`、工业终端监控客户端）的工程规范。

## 1. CommunityToolkit.Mvvm 源生成器模式

全面摒弃传统手写 `INotifyPropertyChanged` 的样板代码：
```csharp
public partial class MainDashboardViewModel : ObservableObject
{
    [ObservableProperty]
    private string _systemStatusText = "运行正常";

    [ObservableProperty]
    private decimal _totalThroughput;

    [RelayCommand]
    private async Task RefreshMetricsAsync(CancellationToken token)
    {
        // 自动生成带异步禁用与异常控制的 IRelayCommand
        TotalThroughput = await _metricService.GetThroughputAsync(token);
    }
}
```

## 2. UI 线程安全与防假死铁律

- 耗时运算（文件读写、网络请求、复杂数据过滤）必须在 `Task.Run` 后台线程中执行；
- 回调更新 UI 必须使用：
  ```csharp
  await Application.Current.Dispatcher.InvokeAsync(() => {
      StatusList.Add(newItem);
  });
  ```

## 3. 大数据量虚拟化与渲染优化

- 数据网格（`DataGrid` / `ListView`）渲染海量流水时，必须显式开启 UI 虚拟化：
  ```xml
  <ListBox VirtualizingStackPanel.IsVirtualizing="True"
           VirtualizingStackPanel.VirtualizationMode="Recycling"
           ScrollViewer.IsDeferredScrollingEnabled="True" />
  ```
