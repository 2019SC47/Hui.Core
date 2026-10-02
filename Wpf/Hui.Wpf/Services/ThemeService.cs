using System.Windows;
using System.Windows.Media;

namespace Hui.Wpf;

/// <summary>
/// 深浅色语义 Token 切换，色板与 19 号方案一致；新增语义键必须同时补齐两套值。
/// </summary>
public sealed class ThemeService
{
    public bool IsDark { get; private set; }

    private static readonly Dictionary<string, string> Light = new()
    {
        ["AppBackground"] = "#F3F5F7",
        ["SurfaceBrush"] = "#FFFFFF",
        ["SurfaceMutedBrush"] = "#F7F8FA",
        ["TextBrush"] = "#202632",
        ["MutedTextBrush"] = "#586474",
        ["LineBrush"] = "#DCE2EA",
        ["AccentBrush"] = "#1766CD",
        ["AccentTextBrush"] = "#FFFFFF",
        ["AccentSubtleBrush"] = "#E9F1FF",
        ["HoverBrush"] = "#0A000000",
        ["DangerBrush"] = "#D92D20",
        ["SuccessBrush"] = "#12805C"
    };

    private static readonly Dictionary<string, string> Dark = new()
    {
        ["AppBackground"] = "#14171C",
        ["SurfaceBrush"] = "#1C2129",
        ["SurfaceMutedBrush"] = "#232A34",
        ["TextBrush"] = "#EDF1F7",
        ["MutedTextBrush"] = "#A8B4C4",
        ["LineBrush"] = "#394352",
        ["AccentBrush"] = "#80B5FF",
        ["AccentTextBrush"] = "#10243D",
        ["AccentSubtleBrush"] = "#26374F",
        ["HoverBrush"] = "#14FFFFFF",
        ["DangerBrush"] = "#F97066",
        ["SuccessBrush"] = "#47CD89"
    };

    public ThemeService(bool? isDark = null)
    {
        IsDark = isDark ?? true;
        Apply();
    }

    public void Toggle()
    {
        IsDark = !IsDark;
        Apply();
    }

    private void Apply()
    {
        var palette = IsDark ? Dark : Light;
        var resources = System.Windows.Application.Current.Resources;
        foreach (var (key, value) in palette)
        {
            resources[key] = Brush(value);
        }
    }

    private static SolidColorBrush Brush(string color) =>
        new((System.Windows.Media.Color)System.Windows.Media.ColorConverter.ConvertFromString(color));
}
