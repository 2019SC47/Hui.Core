using System.Windows;
using System.Windows.Media;

namespace Hui.Wpf;

public sealed class ThemeService
{
    public bool IsDark { get; private set; }

    public void Toggle()
    {
        IsDark = !IsDark;
        var resources = System.Windows.Application.Current.Resources;
        resources["AppBackground"] = Brush(IsDark ? "#17181A" : "#F4F5F7");
        resources["SurfaceBrush"] = Brush(IsDark ? "#222326" : "#FFFFFF");
        resources["TextBrush"] = Brush(IsDark ? "#F2F3F5" : "#1F2329");
        resources["MutedTextBrush"] = Brush(IsDark ? "#A8ABB2" : "#646A73");
        resources["LineBrush"] = Brush(IsDark ? "#333438" : "#E5E6EB");
    }

    private static SolidColorBrush Brush(string color) =>
        new((System.Windows.Media.Color)System.Windows.Media.ColorConverter.ConvertFromString(color));
}
