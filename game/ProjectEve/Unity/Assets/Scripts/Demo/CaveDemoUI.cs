using UnityEngine;
using UnityEngine.Events;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.UI;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class CaveDemoUI : MonoBehaviour
    {
        private CaveDemoSession _session;
        private Font _font;
        private RectTransform _root;
        private Text _objective, _prompt, _message;
        private Text _navigation;
        private RectTransform _health, _stamina;
        private Image _opening;
        private DemoOptions _draft;
        private int _settingsTab;
        private Text _displayCountdown;
        private Text _displayInfo;
        public void ResetSettingsDraft() => _draft = DemoSettings.Current.Copy();
        private static readonly Color Ink = new Color(0.88f, 0.9f, 0.87f);
        private static readonly Color Gold = new Color(0.78f, 0.68f, 0.45f);
        public void Initialize(CaveDemoSession session, Font font)
        {
            _session = session; _font = font;
            var canvasObject = new GameObject("GameInterface", typeof(RectTransform), typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            canvasObject.transform.SetParent(transform, false);
            canvasObject.GetComponent<Canvas>().renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasObject.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280, 720);
            scaler.matchWidthOrHeight = 0.5f;
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.Expand;
            _root = canvasObject.GetComponent<RectTransform>();
            if (EventSystem.current == null)
            {
                var events = new GameObject("InterfaceInput", typeof(EventSystem), typeof(InputSystemUIInputModule));
                events.transform.SetParent(transform, false);
                events.GetComponent<InputSystemUIInputModule>().AssignDefaultActions();
            }
        }
        public void Refresh()
        {
            foreach (Transform child in _root) { child.gameObject.SetActive(false); Destroy(child.gameObject); }
            _objective = _prompt = _message = null;
            _navigation = null;
            _health = _stamina = null; _opening = null;
            _displayCountdown = null;
            _displayInfo = null;
            var state = _session.State;
            if (state == CaveDemoSession.DemoState.Playing) { Hud(); return; }
            if (state == CaveDemoSession.DemoState.Dialogue) { Dialogue(); return; }
            if (state == CaveDemoSession.DemoState.Awakening)
            {
                _opening = Panel("Awakening", 0, 0, 1280, 720, Color.black);
                Label("水滴落下。远处传来风声。", 400, 596, 600, 50, 24);
                return;
            }
            Panel("Veil", 0, 0, 1280, 720, new Color(0.025f, 0.055f, 0.065f, 0.58f));
            Panel("MenuShade", 0, 0, 520, 720, new Color(0.025f, 0.045f, 0.052f, 0.83f));
            if (state != CaveDemoSession.DemoState.Settings && _session.Portrait != null)
            {
                var portrait=Rect("MalePortrait",690,174,490,518).gameObject.AddComponent<RawImage>();
                portrait.texture=_session.Portrait; portrait.raycastTarget=false;
            }
            Label("P R O J E C T   E V E", 76, 58, 500, 48, 33);
            Label(_session.IsChapterOne ? "第 一 章  /  幽 暗 林 原" : "序 章  /  寒 霜 裂 窟", 80, 111, 390, 30, 15, Gold);
            Panel("TitleRule", 80, 164, 330, 1, Gold);
            Label("01", 1140, 55, 70, 60, 34, Gold);
            Label("THE AWAKENING", 1000, 111, 210, 24, 12, Ink, TextAnchor.MiddleRight);
            Panel("CornerRule", 1020, 151, 190, 1, Gold);
            if (state != CaveDemoSession.DemoState.Settings)
            {
                Label("山洞中的微光，指向未知的旅途。", 690, 595, 510, 40, 19, Ink, TextAnchor.MiddleRight);
                Label("单人探索 · 战斗演示", 920, 635, 280, 25, 13, Gold, TextAnchor.MiddleRight);
            }
            if (state == CaveDemoSession.DemoState.MainMenu)
            {
                Button("新游戏", 238, _session.NewGame);
                Button("加载游戏", 304, () => _session.LoadGame(), _session.HasSave);
                Button("第一章样板", 370, _session.StartChapterPrototype);
                Button("角色样板", 436, _session.OpenCompanionStudy);
                Button("设置", 502, _session.OpenSettings);
                Button("退出游戏", 568, _session.Quit);
                Label(_session.HasSave ? "单槽存档 · 样板新开局会覆盖存档" : "第一章为开发入口 · 序章后半仍在制作", 80, 631, 350, 48, 14, Gold);
            }
            else if (state == CaveDemoSession.DemoState.NameEntry)
            {
                Label("留下你的名字", 80, 221, 340, 42, 25);
                Label("旅途从此刻开始", 80, 269, 330, 30, 15, Gold);
                var box = Panel("NameField", 80, 326, 330, 48, new Color(0.16f, 0.2f, 0.21f, 0.8f));
                box.raycastTarget = true;
                var field = box.gameObject.AddComponent<InputField>();
                var value = Label("", 96, 328, 298, 44, 23);
                var placeholder = Label("旅途称呼（建议：灰烬）", 96, 328, 298, 44, 18, new Color(0.6f, 0.65f, 0.65f));
                value.transform.SetParent(box.transform, false); Stretch(value.rectTransform); value.rectTransform.offsetMin = new Vector2(16, 0); value.rectTransform.offsetMax = new Vector2(-16, 0);
                placeholder.transform.SetParent(box.transform, false); Stretch(placeholder.rectTransform); placeholder.rectTransform.offsetMin = new Vector2(16, 0); placeholder.rectTransform.offsetMax = new Vector2(-16, 0);
                field.textComponent = value; field.placeholder = placeholder; field.characterLimit = 16;
                field.targetGraphic = box;
                var begin = Button("开始旅程", 410, () => _session.Begin(field.text), false, true);
                var hint = Label("输入名字后即可出发", 80, 377, 350, 30, 13, Gold);
                field.onValueChanged.AddListener(text =>
                {
                    begin.interactable = !string.IsNullOrWhiteSpace(text);
                    begin.GetComponent<MenuButtonAppearance>().UpdateAppearance();
                    hint.text = begin.interactable ? "按 Enter 或点击开始旅程" : "输入名字后即可出发";
                });
                field.onEndEdit.AddListener(text =>
                {
                    var keyboard = UnityEngine.InputSystem.Keyboard.current;
                    if (keyboard != null && keyboard.enterKey.isPressed && !keyboard.leftAltKey.isPressed && !keyboard.rightAltKey.isPressed) _session.Begin(text);
                });
                Button("返回", 476, _session.MainMenu);
                field.Select(); field.ActivateInputField();
                Label(_session.HasSave ? "开始旅程会覆盖当前山洞存档" : "开始旅程后自动保存", 80, 548, 350, 35, 14, Gold);
            }
            else if (state == CaveDemoSession.DemoState.Paused)
            {
                Label("旅途暂停", 80, 192, 330, 35, 17, Gold);
                Button("继续游戏", 242, _session.Resume);
                Button("保存游戏", 308, () => { if (_session.SaveGame()) _session.ShowMessage("山洞进度已保存。"); });
                Button("加载游戏", 374, () => _session.LoadGame(), _session.HasSave);
                Button("设置", 440, _session.OpenSettings);
                Button("返回主菜单", 506, _session.MainMenu);
                Button("退出游戏", 572, _session.Quit);
            }
            else if (state == CaveDemoSession.DemoState.Settings)
            {
                Settings();
            }
            else
            {
                Label(state == CaveDemoSession.DemoState.Complete ? (_session.IsChapterOne ? "林原探索完成" : "寒窟之外，仍是长夜") : "旅途暂歇", 80, 237, 350, 45, 27);
                Label(state == CaveDemoSession.DemoState.Complete ? (_session.IsChapterOne ? "物资已保存。区域 B、精英与后续剧情仍在制作。" : "微光尽头，山路延伸向远方。\n序章后半仍在制作。") : "从最近的存档再次出发。", 80, 294, 350, 74, 17, Gold);
                if (state == CaveDemoSession.DemoState.Complete && !_session.IsChapterOne) Button("进入第一章样板", 387, _session.StartChapterPrototype);
                else Button("加载游戏", 387, () => _session.LoadGame(), _session.HasSave);
                Button("新游戏", 453, _session.NewGame);
                Button("返回主菜单", 519, _session.MainMenu);
                Button("退出游戏", 585, _session.Quit);
            }
            _message = Label("", 560, 660, 650, 35, 16, Gold, TextAnchor.MiddleRight);
            var buttons = _root.GetComponentsInChildren<Button>();
            if (state == CaveDemoSession.DemoState.Settings)
            {
                var name = _session.DisplayPending ? "保留显示设置" : new[] { "显示", "声音", "操作", "模组" }[_settingsTab];
                foreach (var button in buttons) if (button.name == name) { EventSystem.current.SetSelectedGameObject(button.gameObject); break; }
            }
            else if (state != CaveDemoSession.DemoState.NameEntry)
                foreach (var button in buttons) if (button.interactable) { EventSystem.current.SetSelectedGameObject(button.gameObject); break; }
        }
        private void Dialogue()
        {
            var line = _session.CurrentLine;
            Panel("DialogueVeil", 0, 0, 1280, 720, new Color(.018f,.025f,.045f,.36f));
            Label(_session.IsChapterOne ? "幽暗林原" : "寒霜裂窟", 76, 44, 420, 34, 20, Gold);
            var texture = line.Companion ? _session.CompanionPortrait : line.Speaker == _session.PlayerName ? _session.Portrait : null;
            if (texture != null)
            {
                var height = Mathf.Min(475f, 380f * texture.height / texture.width);
                var width = height * texture.width / texture.height;
                var portrait = Rect("DialoguePortrait", 1240-width, 505-height, width, height).gameObject.AddComponent<RawImage>();
                portrait.texture = texture; portrait.raycastTarget = false;
            }
            Panel("DialogueBand", 40, 500, 1200, 192, new Color(.025f,.035f,.055f,.96f));
            Panel("DialogueRule", 76, 520, 1128, 1, Gold);
            Label(line.Speaker, 76, 530, 380, 32, 23, Gold);
            Label(line.Text, 76, 571, 1100, 66, 22, Ink, TextAnchor.UpperLeft);
            Label($"{_session.DialogueNumber} / {_session.DialogueCount}    F / Enter 继续 · Esc 暂退", 76, 646, 750, 30, 14, Gold);
            var next = ActionButton(_session.DialogueNumber == _session.DialogueCount ? "结束对话" : "继续", 990, 643, 214, _session.AdvanceDialogue);
            EventSystem.current.SetSelectedGameObject(next.gameObject);
        }
        private void Settings()
        {
            if (_draft == null) ResetSettingsDraft();
            Label("设置", 80, 192, 340, 38, 19, Gold);
            Button("显示", 248, () => { _settingsTab = 0; Refresh(); }, true, _settingsTab == 0);
            Button("声音", 314, () => { _settingsTab = 1; Refresh(); }, true, _settingsTab == 1);
            Button("操作", 380, () => { _settingsTab = 2; Refresh(); }, true, _settingsTab == 2);
            Button("模组", 446, () => { _settingsTab = 3; Refresh(); }, true, _settingsTab == 3);
            Button("返回", 558, _session.CloseSettings);
            Label(_settingsTab == 3 ? "修改模组后重启游戏生效" : "修改后点击应用\nAlt + Enter 切换全屏 / 窗口", 80, 510, 360, 42, 13, Gold);
            Panel("SettingsPane", 540, 187, 680, 455, new Color(0.035f, 0.055f, 0.06f, 0.94f));
            Label(_settingsTab == 0 ? "显示与画质" : _settingsTab == 1 ? "声音" : _settingsTab == 2 ? "操作与提示" : "模组", 566, 205, 500, 40, 25);
            if (_session.DisplayPending)
            {
                _displayCountdown = Label("", 566, 275, 620, 72, 20, Gold);
                ActionButton("保留显示设置", 566, 390, 270, _session.KeepDisplay);
                ActionButton("还原", 874, 390, 270, _session.RevertDisplay);
                Label("若画面不可见，15 秒后自动恢复。", 566, 465, 620, 48, 17);
                return;
            }
            if (_settingsTab == 0)
            {
                Choice("窗口模式", 267, new[] { "无边框全屏", "窗口", "独占全屏" }[_draft.displayMode], () => { _draft.displayMode = (_draft.displayMode + 1) % 3; });
                var sizes = DemoSettings.Resolutions();
                var sizeLabel = DemoSettings.RenderResolution(_draft);
                Choice("分辨率", 315, sizeLabel.x + " × " + sizeLabel.y + (_draft.displayMode == 0 ? "（原生）" : ""), () =>
                {
                    if (_draft.displayMode == 0) return;
                    var index = sizes.FindIndex(size => size.x == _draft.width && size.y == _draft.height);
                    var size = sizes[(index + 1) % sizes.Count]; _draft.width = size.x; _draft.height = size.y;
                });
                Choice("画质", 363, new[] { "低", "中", "高" }[_draft.quality], () => { _draft.quality = (_draft.quality + 1) % 3; });
                Choice("垂直同步", 411, _draft.vsync ? "开启" : "关闭", () => { _draft.vsync = !_draft.vsync; });
                var limits = new[] { 30, 60, 120, 0 };
                Choice("帧率上限", 459, _draft.frameLimit == 0 ? "不限" : _draft.frameLimit + " FPS", () => { _draft.frameLimit = limits[(System.Array.IndexOf(limits, _draft.frameLimit) + 1) % limits.Length]; });
                _displayInfo = Label("", 566, 515, 620, 64, 14, Gold);
            }
            else if (_settingsTab == 1)
            {
                Volume("主音量", 278, _draft.masterVolume, value => _draft.masterVolume = value);
                Volume("环境声音", 355, _draft.ambienceVolume, value => _draft.ambienceVolume = value);
                Volume("动作与命中", 432, _draft.effectsVolume, value => _draft.effectsVolume = value);
                Label("应用后生效；数值会随设置保存。", 566, 515, 620, 36, 14, Gold);
            }
            else if (_settingsTab == 2)
            {
                Choice("人物朝向", 278, _draft.mouseFacing ? "跟随鼠标" : "跟随移动方向", () => { _draft.mouseFacing = !_draft.mouseFacing; });
                Choice("操作提示", 338, _draft.showControls ? "显示" : "隐藏", () => { _draft.showControls = !_draft.showControls; });
                Label("WASD  移动     F  拾取 / 调查\n左键  普攻     右键  重击\nSpace  闪避     Esc  暂停\n移动朝向模式下，攻击沿人物面朝方向。", 566, 403, 620, 133, 17);
            }
            else
            {
                var registry = Mods.ModRegistry.Current;
                var report = new System.Text.StringBuilder();
                report.AppendLine("已加载 " + (registry?.Loaded.Count ?? 0) + " 个模组");
                if (registry != null)
                {
                    foreach (var mod in registry.Loaded) report.AppendLine(mod.name + "  " + mod.version);
                    if (registry.Issues.Count > 0) report.AppendLine("有 " + registry.Issues.Count + " 项未加载或使用默认数据；详见 Player.log");
                }
                Label(report.ToString(), 566, 267, 620, 160, 17);
                Label("模组包含数据和贴图。\n放入目录后重启；示例默认禁用。\n启用方式与内容键见 Mod 接入规范。", 566, 432, 620, 112, 16, Gold);
                ActionButton("复制模组目录", 566, 573, 270, () => { GUIUtility.systemCopyBuffer = Mods.ModRegistry.PortableDirectory; _session.ShowMessage("模组目录已复制。"); });
                ActionButton("复制用户模组目录", 874, 573, 270, () => { GUIUtility.systemCopyBuffer = Mods.ModRegistry.UserDirectory; _session.ShowMessage("用户模组目录已复制。"); });
                return;
            }
            ActionButton("应用设置", 566, 573, 270, () => _session.ApplySettings(_draft), true);
            ActionButton("恢复默认", 874, 573, 270, () => { _draft = new DemoOptions(); Refresh(); });
        }
        private void Choice(string title, float y, string value, UnityAction next)
        {
            Label(title, 566, y, 225, 40, 18);
            ActionButton(value + "   ›", 805, y, 381, () => { next(); Refresh(); });
        }
        private void Volume(string title, float y, float value, UnityAction<float> change)
        {
            Label(title, 566, y, 225, 40, 18);
            var percent = Label(Mathf.RoundToInt(value * 100) + "%", 1131, y, 65, 40, 16, Gold, TextAnchor.MiddleRight);
            var area = Panel(title + "Slider", 806, y + 5, 310, 32, new Color(0.1f, 0.15f, 0.16f)); area.raycastTarget = true;
            var track = Panel("Track", 0, 0, 1, 1, new Color(0.28f, 0.33f, 0.34f)); track.transform.SetParent(area.transform, false); Stretch(track.rectTransform); track.rectTransform.offsetMin = new Vector2(4, 12); track.rectTransform.offsetMax = new Vector2(-4, -12);
            var fill = Panel("Fill", 0, 0, 1, 1, Gold); fill.transform.SetParent(track.transform, false); Stretch(fill.rectTransform);
            var handle = Panel("Handle", 0, 0, 8, 24, Ink); handle.transform.SetParent(area.transform, false); Stretch(handle.rectTransform);
            handle.rectTransform.anchorMin = new Vector2(0, 0.5f); handle.rectTransform.anchorMax = new Vector2(1, 0.5f); handle.rectTransform.sizeDelta = new Vector2(8, 24); handle.raycastTarget = true;
            var slider = area.gameObject.AddComponent<Slider>(); slider.fillRect = fill.rectTransform; slider.handleRect = handle.rectTransform; slider.targetGraphic = handle;
            slider.value = value; slider.onValueChanged.AddListener(amount => { change(amount); percent.text = Mathf.RoundToInt(amount * 100) + "%"; });
        }
        private void Hud()
        {
            Panel("Vitals", 32, 30, 286, 104, new Color(0.025f, 0.045f, 0.05f, 0.72f));
            Label(_session.PlayerName, 48, 38, 250, 33, 21);
            Panel("HealthTrack", 48, 83, 250, 5, new Color(0.22f, 0.26f, 0.26f));
            _health = Panel("Health", 48, 83, 250, 5, Ink).rectTransform;
            Panel("StaminaTrack", 48, 101, 250, 3, new Color(0.22f, 0.26f, 0.26f));
            _stamina = Panel("Stamina", 48, 101, 250, 3, Gold).rectTransform;
            Label("当前目标", 932, 34, 300, 25, 14, Gold, TextAnchor.MiddleRight);
            _objective = Label("", 822, 65, 410, 35, 22, Ink, TextAnchor.MiddleRight);
            Panel("ObjectiveRule", 992, 113, 240, 1, Gold);
            if (_session.IsChapterOne) _navigation = Label("", 822, 122, 410, 45, 15, Gold, TextAnchor.MiddleRight);
            _prompt = Label("", 380, 547, 520, 45, 23, Ink, TextAnchor.MiddleCenter);
            _message = Label("", 250, 602, 780, 46, 18, Ink, TextAnchor.MiddleCenter);
            var footer = Panel("Footer", 0, 670, 1280, 50, new Color(0.025f, 0.045f, 0.05f, 0.78f)).rectTransform;
            footer.anchorMin = Vector2.zero; footer.anchorMax = new Vector2(1, 0); footer.pivot = Vector2.zero; footer.anchoredPosition = Vector2.zero; footer.sizeDelta = new Vector2(0, 50);
            if (DemoSettings.Current.showControls)
            {
                var controls = Label("WASD  移动     F  交互     左键  普攻     右键  重击     Space  闪避", 32, 678, 1050, 30, 14, Ink).rectTransform;
                controls.anchorMin = controls.anchorMax = Vector2.zero; controls.pivot = Vector2.zero; controls.anchoredPosition = new Vector2(32, 8);
            }
            var pause = Label("Esc  暂停", 1120, 678, 125, 30, 14, Gold, TextAnchor.MiddleRight).rectTransform;
            pause.anchorMin = pause.anchorMax = new Vector2(1, 0); pause.pivot = new Vector2(1, 0); pause.anchoredPosition = new Vector2(-35, 8);
        }
        private void Update()
        {
            if (_objective != null) _objective.text = _session.Objective;
            if (_navigation != null) _navigation.text = _session.NavigationHint;
            if (_prompt != null) _prompt.text = string.IsNullOrEmpty(_session.Prompt) ? "" : "F   /   " + _session.Prompt;
            if (_message != null) _message.text = _session.Message;
            if (_health != null) _health.sizeDelta = new Vector2(250 * _session.HealthFraction, 5);
            if (_stamina != null) _stamina.sizeDelta = new Vector2(250 * _session.StaminaFraction, 3);
            if (_opening != null) _opening.color = new Color(0, 0, 0, _session.OpeningAlpha);
            if (_displayCountdown != null) _displayCountdown.text = "保留新的显示设置？\n" + _session.DisplaySeconds + " 秒后自动还原";
            if (_displayInfo != null)
                _displayInfo.text = $"实际渲染：{Screen.width} × {Screen.height} · 抗锯齿：{QualitySettings.antiAliasing}×\n"
                    + (_draft.displayMode == 0 ? "无边框采用原生尺寸；窗口分辨率单独保留。" : "显示修改需确认保留；垂直同步受刷新率约束。");
        }
        private RectTransform Rect(string name, float x, float y, float width, float height)
        {
            var item = new GameObject(name, typeof(RectTransform)); item.transform.SetParent(_root, false);
            var rect = item.GetComponent<RectTransform>();
            rect.anchorMin = rect.anchorMax = new Vector2(0, 1); rect.pivot = new Vector2(0, 1);
            rect.anchoredPosition = new Vector2(x, -y); rect.sizeDelta = new Vector2(width, height);
            return rect;
        }
        private Image Panel(string name, float x, float y, float width, float height, Color color)
        {
            var panel = Rect(name, x, y, width, height).gameObject.AddComponent<Image>(); panel.color = color; panel.raycastTarget = false;
            if (name == "Veil" || name == "Awakening") Stretch(panel.rectTransform);
            if (name == "MenuShade")
            {
                panel.rectTransform.anchorMin = Vector2.zero; panel.rectTransform.anchorMax = new Vector2(0, 1);
                panel.rectTransform.pivot = new Vector2(0, 0.5f); panel.rectTransform.anchoredPosition = Vector2.zero; panel.rectTransform.sizeDelta = new Vector2(width, 0);
            }
            return panel;
        }
        private Text Label(string text, float x, float y, float width, float height, int size, Color? color = null, TextAnchor alignment = TextAnchor.MiddleLeft)
        {
            var label = Rect("Text", x, y, width, height).gameObject.AddComponent<Text>();
            label.font = _font; label.fontSize = size; label.color = color ?? Ink; label.text = text; label.alignment = alignment;
            label.raycastTarget = false; label.horizontalOverflow = HorizontalWrapMode.Wrap; label.verticalOverflow = VerticalWrapMode.Truncate;
            return label;
        }
        private Button Button(string text, float y, UnityAction action, bool enabled = true, bool primary = false)
        {
            var background = Panel(text, 72, y, 348, 54, new Color(0.12f, 0.18f, 0.18f, 0.12f));
            background.raycastTarget = true;
            var button = background.gameObject.AddComponent<Button>(); button.targetGraphic = background; button.interactable = enabled;
            var colors = button.colors;
            colors.normalColor = new Color(1, 1, 1, 0.1f); colors.highlightedColor = new Color(0.9f, 0.85f, 0.7f, 1);
            colors.selectedColor = colors.highlightedColor; colors.pressedColor = Gold; colors.disabledColor = new Color(0.4f, 0.4f, 0.4f, 0.1f); button.colors = colors;
            var label = Label(text, 91, y + 4, 305, 46, 25, enabled ? Ink : new Color(0.38f, 0.43f, 0.43f));
            label.transform.SetParent(background.transform, false); Stretch(label.rectTransform); label.rectTransform.offsetMin = new Vector2(19, 0);
            Panel("MenuRule", 80, y + 53, 330, 1, new Color(Gold.r, Gold.g, Gold.b, 0.26f));
            background.gameObject.AddComponent<MenuButtonAppearance>().Configure(button, label, primary);
            button.onClick.AddListener(action); return button;
        }
        private Button ActionButton(string text, float x, float y, float width, UnityAction action, bool primary = false)
        {
            var background = Panel(text, x, y, width, 42, new Color(0.12f, 0.18f, 0.18f, 0.4f)); background.raycastTarget = true;
            var button = background.gameObject.AddComponent<Button>(); button.targetGraphic = background;
            var label = Label(text, 0, 0, width, 42, 18);
            label.transform.SetParent(background.transform, false); Stretch(label.rectTransform); label.rectTransform.offsetMin = new Vector2(12, 0); label.rectTransform.offsetMax = new Vector2(-12, 0);
            background.gameObject.AddComponent<MenuButtonAppearance>().Configure(button, label, primary);
            button.onClick.AddListener(action); return button;
        }
        private static void Stretch(RectTransform rect)
        {
            rect.anchorMin = Vector2.zero; rect.anchorMax = Vector2.one; rect.pivot = new Vector2(0.5f, 0.5f);
            rect.offsetMin = rect.offsetMax = Vector2.zero;
        }
    }
}
