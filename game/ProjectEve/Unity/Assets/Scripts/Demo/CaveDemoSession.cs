using System;
using System.IO;
using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Interaction;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class CaveDemoSession : MonoBehaviour
    {
        public enum DemoState { MainMenu, NameEntry, Awakening, Playing, Paused, Settings, Defeated, Complete }
        [Serializable] public sealed class SaveData
        {
            public int version = 3;
            public string playerName;
            public float health;
            public Vector3 position;
            public bool hasSword;
            public bool enemyDefeated;
            public bool chapterOne;
            public int defeatedMask;
            public bool trailExplored, chestOpened, chapterCompleted;
            public int supplies;
            public int awardedChest, awardedCompletion;
        }
        [SerializeField] private GameObject player;
        [SerializeField] private Font interfaceFont;
        private Health _health;
        private PlayerCombat _combat;
        private PlayerInteractor _interactor;
        private CaveDemoUI _ui;
        private DemoState _settingsReturn;
        private float _openingStarted;
        private float _messageUntil;
        private string _message;
        private static SaveData _pendingLoad;
        private static bool _pendingNew;
        private DemoOptions _displayBackup;
        private float _displayDeadline;
        private ChapterOneArea _chapter;
        private bool _startChapter;
        public bool IsChapterOne => _chapter != null;
        public string NavigationHint => IsChapterOne ? _chapter.NavigationHint : "";
        public bool DisplayPending => _displayBackup != null;
        public int DisplaySeconds => Mathf.Max(0, Mathf.CeilToInt(_displayDeadline - Time.unscaledTime));
        public static CaveDemoSession Instance { get; private set; }
        public static bool CanPlay => Instance == null || Instance.State == DemoState.Playing;
        public DemoState State { get; private set; } = DemoState.MainMenu;
        public string PlayerName { get; private set; }
        public bool EnemyDefeated { get; private set; }
        public string SavePath => Path.Combine(Application.persistentDataPath,
            Array.Exists(Environment.GetCommandLineArgs(), value => value == "-eveCapture" || value == "-eveChapterCapture" || value == "-eveSmoke" || value == "-eveModCheck") ? "qa-checkpoint.json" : "cave-checkpoint.json");
        public float HealthFraction => _health.Current / _health.Maximum;
        public float StaminaFraction => _combat.Stamina / 100f;
        public string Objective => IsChapterOne ? _chapter.Objective : !_combat.HasSword ? "找到旧铁剑" : !EnemyDefeated ? "击败洞中的敌人" : "沿光亮离开山洞";
        public string Prompt => _interactor.CurrentPrompt;
        public string Message => Time.unscaledTime < _messageUntil ? _message : "";
        public float OpeningAlpha => 1f - Mathf.Clamp01((Time.unscaledTime - _openingStarted - 1f) / 2f);
        public void Configure(GameObject value, Font font) { player = value; interfaceFont = font; }
        private void Awake()
        {
            Instance = this;
            _chapter = FindFirstObjectByType<ChapterOneArea>();
            _health = player.GetComponent<Health>();
            _combat = player.GetComponent<PlayerCombat>();
            _interactor = player.GetComponent<PlayerInteractor>();
            _health.Died += OnPlayerDied;
            DemoSettings.Load();
            player.AddComponent<PlayerFeedback>();
            player.AddComponent<Mods.ModPlayerAppearance>();
        }
        private void Start()
        {
            _ui = gameObject.AddComponent<CaveDemoUI>();
            _ui.Initialize(this, interfaceFont);
            if (_pendingLoad != null) { var data = _pendingLoad; _pendingLoad = null; ApplySave(data); }
            else if (_pendingNew) { _pendingNew = false; ChangeState(DemoState.NameEntry); }
            else ChangeState(DemoState.MainMenu);
        }
        private void OnDestroy()
        {
            if (_health != null) _health.Died -= OnPlayerDied;
            if (Instance == this) Instance = null;
            Time.timeScale = 1f;
        }
        private void ChangeState(DemoState state)
        {
            State = state;
            Time.timeScale = state == DemoState.Paused || state == DemoState.Settings ? 0f : 1f;
            _ui?.Refresh();
        }
        private void OnPlayerDied() => ChangeState(DemoState.Defeated);
        public void NewGame()
        {
            _startChapter = false;
            if (IsChapterOne) { _pendingNew = true; Reload(false); return; }
            if (State == DemoState.MainMenu && string.IsNullOrEmpty(PlayerName)) ChangeState(DemoState.NameEntry);
            else { _pendingNew = true; Reload(false); }
        }
        public void MainMenu() { if (State == DemoState.Paused || State == DemoState.Complete) SaveGame(); _pendingLoad = null; _pendingNew = false; Reload(false); }
        public void StartChapterPrototype()
        {
            if (string.IsNullOrEmpty(PlayerName)) { _startChapter = true; ChangeState(DemoState.NameEntry); return; }
            _pendingLoad = new SaveData { playerName = PlayerName, health = 100f, hasSword = true, chapterOne = true, position = new Vector3(-8f, 1f, -12f) };
            Reload(true);
        }
        public void CompleteChapterArea() => ChangeState(DemoState.Complete);
        public bool Begin(string name)
        {
            if (State != DemoState.NameEntry || string.IsNullOrWhiteSpace(name) || name.Trim().Length > 16) return false;
            PlayerName = name.Trim();
            if (_startChapter) { StartChapterPrototype(); return true; }
            _openingStarted = Time.unscaledTime;
            ChangeState(DemoState.Awakening);
            return true;
        }
        private void Update()
        {
            if (DisplayPending && Time.unscaledTime >= _displayDeadline) RevertDisplay();
            if (Keyboard.current != null && Keyboard.current.enterKey.wasPressedThisFrame
                && (Keyboard.current.leftAltKey.isPressed || Keyboard.current.rightAltKey.isPressed) && !DisplayPending)
            {
                var options = DemoSettings.Current.Copy(); options.displayMode = Screen.fullScreen ? 1 : 0;
                DemoSettings.Apply(options, true); DemoSettings.Save();
            }
            if (State == DemoState.Awakening && Time.unscaledTime - _openingStarted >= 3f)
            {
                ChangeState(DemoState.Playing);
                ShowMessage("冷风从洞口吹来。先找到能够防身的东西。");
                SaveGame();
            }
            if (Keyboard.current == null || !Keyboard.current.escapeKey.wasPressedThisFrame) return;
            if (State == DemoState.Playing) ChangeState(DemoState.Paused);
            else if (State == DemoState.Paused) Resume();
            else if (State == DemoState.Settings) CloseSettings();
            else if (State == DemoState.NameEntry) ChangeState(DemoState.MainMenu);
        }
        public void Pause() { if (State == DemoState.Playing) ChangeState(DemoState.Paused); }
        public void Resume() => ChangeState(DemoState.Playing);
        public void OpenSettings() { _settingsReturn = State; _message = null; _ui.ResetSettingsDraft(); ChangeState(DemoState.Settings); }
        public void CloseSettings() { if (DisplayPending) RevertDisplay(); ChangeState(_settingsReturn); }
        public void ApplySettings(DemoOptions options)
        {
            var previous = DemoSettings.Current.Copy();
            var displayChanged = options.width != previous.width || options.height != previous.height || options.displayMode != previous.displayMode;
            DemoSettings.Apply(options, displayChanged);
            if (displayChanged) { _displayBackup = previous; _displayDeadline = Time.unscaledTime + 15f; }
            else { DemoSettings.Save(); ShowMessage("设置已保存。"); }
            _ui.ResetSettingsDraft(); _ui.Refresh();
        }
        public void KeepDisplay() { _displayBackup = null; DemoSettings.Save(); ShowMessage("显示设置已保存。"); _ui.ResetSettingsDraft(); _ui.Refresh(); }
        public void RevertDisplay()
        {
            if (!DisplayPending) return;
            var previous = _displayBackup; _displayBackup = null; DemoSettings.Apply(previous, true); _ui.ResetSettingsDraft(); _ui.Refresh();
        }
        public void Quit() { SaveGame(); PlayerPrefs.Save(); Application.Quit(); }
        public void NotifyEnemyDefeated() { EnemyDefeated = true; ShowMessage("洞口已经安全。沿着光亮离开山洞。"); SaveGame(); }
        public void ShowMessage(string value) { _message = value; _messageUntil = Time.unscaledTime + 5f; }
        public bool TryComplete()
        {
            if (State != DemoState.Playing) return false;
            if (!_combat.HasSword || !EnemyDefeated) { ShowMessage("先拾取旧铁剑，击败挡路的敌人。"); return false; }
            SaveGame();
            ChangeState(DemoState.Complete);
            return true;
        }
        public bool HasSave => ReadSave() != null;
        public SaveData CaptureSave() => new SaveData
        {
            playerName = PlayerName, health = _health.Current, position = player.transform.position,
            hasSword = _combat.HasSword, enemyDefeated = EnemyDefeated, chapterOne = IsChapterOne,
            defeatedMask = IsChapterOne ? _chapter.DefeatedMask : 0, trailExplored = IsChapterOne && _chapter.TrailExplored,
            chestOpened = IsChapterOne && _chapter.ChestOpened, chapterCompleted = IsChapterOne && _chapter.Completed,
            supplies = IsChapterOne ? _chapter.Supplies : 0,
            awardedChest = IsChapterOne ? _chapter.AwardedChest : 0, awardedCompletion = IsChapterOne ? _chapter.AwardedCompletion : 0
        };
        public bool SaveGame()
        {
            if (string.IsNullOrEmpty(PlayerName) || _health.IsDead) return false;
            try
            {
                Directory.CreateDirectory(Application.persistentDataPath);
                File.WriteAllText(SavePath + ".tmp", JsonUtility.ToJson(CaptureSave(), true));
                if (File.Exists(SavePath)) File.Replace(SavePath + ".tmp", SavePath, null);
                else File.Move(SavePath + ".tmp", SavePath);
                return true;
            }
            catch (IOException) { ShowMessage("无法写入存档，请检查磁盘空间和目录权限。"); return false; }
            catch (UnauthorizedAccessException) { ShowMessage("当前目录没有存档写入权限。"); return false; }
        }
        private SaveData ReadSave()
        {
            try
            {
                if (!File.Exists(SavePath)) return null;
                var data = JsonUtility.FromJson<SaveData>(File.ReadAllText(SavePath));
                if (data == null || data.version < 1 || data.version > 3 || string.IsNullOrWhiteSpace(data.playerName) || data.playerName.Length > 16
                    || !float.IsFinite(data.health) || data.health <= 0f || data.health > 100f
                    || !float.IsFinite(data.position.x) || !float.IsFinite(data.position.y) || !float.IsFinite(data.position.z)
                    || data.position.y < -3f || data.position.y > 6f) return null;
                if (data.version == 1) { data.chapterOne = false; data.defeatedMask = 0; data.trailExplored = data.chestOpened = data.chapterCompleted = false; data.supplies = 0; }
                if (data.version < 3) { data.awardedChest = data.chestOpened ? 5 : 0; data.awardedCompletion = data.chapterCompleted ? 8 : 0; }
                if (data.chapterOne)
                {
                    if (Mathf.Abs(data.position.x) > 19f || Mathf.Abs(data.position.z) > 24f || data.defeatedMask < 0 || data.defeatedMask > 15
                        || !data.hasSword || data.awardedChest < 0 || data.awardedChest > 1000 || data.awardedCompletion < 0 || data.awardedCompletion > 1000
                        || (data.chestOpened != (data.awardedChest > 0)) || (data.chapterCompleted != (data.awardedCompletion > 0))
                        || data.supplies != data.awardedChest + data.awardedCompletion
                        || (data.chapterCompleted && (!data.chestOpened || !data.trailExplored || data.defeatedMask != 15))) return null;
                }
                else if (Mathf.Abs(data.position.x) > 8f || data.position.z < -16f || data.position.z > 25f) return null;
                return data;
            }
            catch (Exception exception) when (exception is IOException || exception is UnauthorizedAccessException || exception is ArgumentException) { return null; }
        }
        public bool LoadGame()
        {
            var data = ReadSave();
            if (data == null) { ShowMessage("没有可用的旅程存档。"); return false; }
            _pendingLoad = data;
            Reload(data.chapterOne);
            return true;
        }
        private void ApplySave(SaveData data)
        {
            PlayerName = data.playerName;
            _health.Restore(data.health);
            var controller = player.GetComponent<CharacterController>();
            controller.enabled = false;
            player.transform.position = data.position;
            controller.enabled = true;
            if (data.hasSword) { _combat.EquipSword(); GameObject.Find("OldIronSword")?.SetActive(false); }
            EnemyDefeated = data.enemyDefeated;
            if (EnemyDefeated) GameObject.Find("CaveEnemy_Prototype")?.SetActive(false);
            if (IsChapterOne) _chapter.Restore(data);
            ChangeState(DemoState.Playing);
            ShowMessage(IsChapterOne ? "第一章区域 A · 开发样板。调查路标，探索岔路，再返回营火。" : "已返回山洞存档。");
            SaveGame();
        }
        private static void Reload(bool chapter) { Time.timeScale = 1f; SceneManager.LoadScene(chapter ? "02_ChapterOneDemo" : "01_CaveDemo"); }
    }
}
