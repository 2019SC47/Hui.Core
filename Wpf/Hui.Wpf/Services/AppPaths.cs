using System.IO;

namespace Hui.Wpf;

/// <summary>
/// 安装后的路径以 exe 所在目录为准；快捷方式或计划任务启动时工作目录不一定是安装目录。
/// </summary>
internal static class AppPaths
{
    public static string SettingsFile { get; } = Path.Combine(AppContext.BaseDirectory, "appsettings.json");

    public static string LogsDirectory { get; } = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Hui", "logs");
}
