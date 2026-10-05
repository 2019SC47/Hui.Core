using System;
using System.Collections.Generic;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    [Serializable]
    public sealed class DemoOptions
    {
        public int displayMode = 1;
        public int width = 1280;
        public int height = 720;
        public int quality = 2;
        public bool vsync = true;
        public int frameLimit = 60;
        public float masterVolume = 0.65f;
        public float ambienceVolume = 0.7f;
        public float effectsVolume = 0.8f;
        public bool mouseFacing;
        public bool showControls = true;
        public DemoOptions Copy() => (DemoOptions)MemberwiseClone();
    }
    public static class DemoSettings
    {
        public static DemoOptions Current { get; private set; } = new DemoOptions();
        public static bool IsAutomation => Array.Exists(Environment.GetCommandLineArgs(), value => value == "-eveSmoke" || value == "-eveCapture" || value == "-eveChapterCapture" || value == "-eveModCheck" || value == "-eveStoryCapture");
        private static string Key => IsAutomation ? "QA.Options.v1" : "Options.v1";
        public static FullScreenMode Mode(int value) => value == 0 ? FullScreenMode.FullScreenWindow : value == 2 ? FullScreenMode.ExclusiveFullScreen : FullScreenMode.Windowed;
        public static Vector2Int NativeResolution
        {
            get
            {
                var display = Screen.mainWindowDisplayInfo;
                return display.width > 0 && display.height > 0
                    ? new Vector2Int(display.width, display.height)
                    : new Vector2Int(Screen.currentResolution.width, Screen.currentResolution.height);
            }
        }
        public static Vector2Int RenderResolution(DemoOptions options) => options.displayMode == 0
            ? NativeResolution : new Vector2Int(options.width, options.height);
        public static List<Vector2Int> Resolutions()
        {
            var result = new List<Vector2Int> { new Vector2Int(960,540), new Vector2Int(1280,720), new Vector2Int(1600,900), new Vector2Int(1920,1080) };
            foreach (var resolution in Screen.resolutions)
            {
                var size = new Vector2Int(resolution.width, resolution.height);
                if (size.x >= 960 && size.y >= 540 && !result.Contains(size)) result.Add(size);
            }
            var saved = new Vector2Int(Current.width, Current.height);
            if (!result.Contains(saved)) result.Add(saved);
            result.Sort((left, right) => left.x != right.x ? left.x.CompareTo(right.x) : left.y.CompareTo(right.y));
            return result;
        }
        public static void Load()
        {
            var json = PlayerPrefs.GetString(Key, "");
            try { Current = string.IsNullOrEmpty(json) ? new DemoOptions() : JsonUtility.FromJson<DemoOptions>(json) ?? new DemoOptions(); }
            catch (ArgumentException) { Current = new DemoOptions(); }
            Current.width = Mathf.Clamp(Current.width, 960, 7680); Current.height = Mathf.Clamp(Current.height, 540, 4320);
            Current.displayMode = Mathf.Clamp(Current.displayMode, 0, 2); Current.quality = Mathf.Clamp(Current.quality, 0, 2);
            Current.masterVolume = Mathf.Clamp01(Current.masterVolume); Current.ambienceVolume = Mathf.Clamp01(Current.ambienceVolume); Current.effectsVolume = Mathf.Clamp01(Current.effectsVolume);
            if (Current.frameLimit != 30 && Current.frameLimit != 60 && Current.frameLimit != 120 && Current.frameLimit != 0) Current.frameLimit = 60;
            if (IsAutomation && !Application.isEditor)
            {
                Current.width = Screen.width; Current.height = Screen.height;
                Current.displayMode = Screen.fullScreenMode == FullScreenMode.Windowed ? 1 : Screen.fullScreenMode == FullScreenMode.ExclusiveFullScreen ? 2 : 0;
            }
            Apply(Current, !IsAutomation && !Application.isEditor);
        }
        public static void Apply(DemoOptions options, bool display)
        {
            Current = options.Copy();
            AudioListener.volume = Current.masterVolume;
            QualitySettings.vSyncCount = Current.vsync ? 1 : 0;
            Application.targetFrameRate = Current.frameLimit == 0 ? -1 : Current.frameLimit;
            QualitySettings.antiAliasing = Current.quality == 0 ? 0 : Current.quality == 1 ? 2 : 4;
            QualitySettings.shadows = Current.quality == 0 ? ShadowQuality.Disable : ShadowQuality.All;
            QualitySettings.shadowResolution = Current.quality == 2 ? ShadowResolution.High : ShadowResolution.Medium;
            QualitySettings.shadowDistance = Current.quality == 0 ? 0 : Current.quality == 1 ? 30 : 50;
            if (display && !Application.isEditor)
            {
                var size = RenderResolution(Current);
                Screen.SetResolution(size.x, size.y, Mode(Current.displayMode));
                Debug.Log($"PROJECT_EVE_DISPLAY_REQUEST: {size.x}x{size.y} mode={Mode(Current.displayMode)}");
            }
        }
        public static void Save() { PlayerPrefs.SetString(Key, JsonUtility.ToJson(Current)); PlayerPrefs.Save(); }
    }
}
