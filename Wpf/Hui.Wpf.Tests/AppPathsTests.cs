using System.IO;
using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

/// <summary>
/// appsettings.json 必须与 exe 同目录解析：安装后的快捷方式启动时工作目录不一定是安装目录。
/// </summary>
public class AppPathsTests
{
    [Fact]
    public void SettingsFileSitsNextToExecutable()
    {
        Assert.Equal(Path.Combine(AppContext.BaseDirectory, "appsettings.json"), AppPaths.SettingsFile);
    }

    [Fact]
    public void SettingsFileIsCopiedNextToBinary()
    {
        Assert.True(File.Exists(AppPaths.SettingsFile), $"缺少 {AppPaths.SettingsFile}");
    }
}
