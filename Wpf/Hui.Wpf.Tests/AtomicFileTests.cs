using System.IO;
using Hui.Wpf;
using Xunit;

namespace Hui.Wpf.Tests;

/// <summary>
/// 本地状态文件（播放队列）在多开实例下用整体替换写入，读侧不应看到半截 JSON。
/// </summary>
public class AtomicFileTests
{
    [Fact]
    public void ReplacesExistingFileWithoutTempResidue()
    {
        var directory = Directory.CreateTempSubdirectory();
        try
        {
            var path = Path.Combine(directory.FullName, "player-queue.json");
            File.WriteAllText(path, "old");

            AtomicFile.WriteAllText(path, "new");

            Assert.Equal("new", File.ReadAllText(path));
            Assert.Equal(new[] { path }, Directory.GetFiles(directory.FullName));
        }
        finally
        {
            directory.Delete(recursive: true);
        }
    }

    [Fact]
    public void CreatesMissingDirectory()
    {
        var directory = Directory.CreateTempSubdirectory();
        try
        {
            var path = Path.Combine(directory.FullName, "Hui", "player-queue.json");

            AtomicFile.WriteAllText(path, "{}");

            Assert.Equal("{}", File.ReadAllText(path));
        }
        finally
        {
            directory.Delete(recursive: true);
        }
    }
}
