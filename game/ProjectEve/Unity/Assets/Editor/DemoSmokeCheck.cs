using System;
using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Demo;
using UnityEditor;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;

namespace ProjectEve.EditorTools
{
    [InitializeOnLoad]
    public static class DemoSmokeCheck
    {
        private static int _stage;
        private static double _deadline;
        private static CaveDemoSession _session;
        private static PlayerCombat _combat;
        private static Health _health;
        private static Keyboard _keyboard;
        private static Vector3 _movementOrigin;
        private static double _movementUntil;
        private static Vector3 _attackOrigin;
        private static void InjectMovement()
        {
            if (_keyboard == null || InputState.currentUpdateType != InputUpdateType.Dynamic) return;
            InputState.Change(_keyboard, _stage == 10 ? new KeyboardState(Key.W) : new KeyboardState());
            _keyboard.MakeCurrent();
        }
        static DemoSmokeCheck()
        {
            if (!Array.Exists(Environment.GetCommandLineArgs(), value => value == "-eveSmoke")) return;
            EditorApplication.playModeStateChanged += OnPlayModeChanged;
        }
        public static void Run()
        {
            M2DemoBuilder.Build();
            EditorApplication.isPlaying = true;
        }
        private static void OnPlayModeChanged(PlayModeStateChange state)
        {
            if (state != PlayModeStateChange.EnteredPlayMode) return;
            _stage = 0;
            _deadline = EditorApplication.timeSinceStartup + 60f;
            Application.logMessageReceived += OnLog;
            EditorApplication.update += Check;
        }
        private static void OnLog(string condition, string trace, LogType type)
        {
            if (type == LogType.Exception || type == LogType.Error || type == LogType.Assert)
            {
                Debug.Log("PROJECT_EVE_SMOKE_ERROR: " + condition);
                EditorApplication.Exit(1);
            }
        }
        private static void Check()
        {
            try
            {
                if (EditorApplication.timeSinceStartup > _deadline) throw new Exception("Smoke check timed out");
                if (_stage == 10 && _keyboard != null) { _keyboard.MakeCurrent(); InputSystem.QueueStateEvent(_keyboard, new KeyboardState(Key.W)); }
                if (_stage == 0)
                {
                    _session = CaveDemoSession.Instance;
                    if (_session == null || _session.GetComponent<CaveDemoUI>() == null) return;
                    Require(_session != null && !CaveDemoSession.CanPlay, "Name screen must block gameplay");
                    _combat = GameObject.Find("Player").GetComponent<PlayerCombat>();
                    _health = _combat.GetComponent<Health>();
                    _session.NewGame();
                    Require(!_session.Begin("   "), "Blank name accepted");
                    Require(!_combat.TryAttack(false), "Attack allowed before awakening");
                    var field = _session.GetComponentInChildren<InputField>();
                    var begin = GameObject.Find("开始旅程").GetComponent<Button>();
                    field.text = "   "; Require(!begin.interactable, "Whitespace enables journey button");
                    var disabledColor = begin.GetComponentInChildren<Text>().color;
                    field.text = "SmokePlayer";
                    Require(begin.interactable && begin.GetComponentInChildren<Text>().color != disabledColor, "Valid name does not change button color");
                    begin.onClick.Invoke();
                    Require(_session.State == CaveDemoSession.DemoState.Awakening && _session.PlayerName == "SmokePlayer", "Journey button does not begin game");
                    _stage++;
                }
                else if (_stage == 1 && CaveDemoSession.CanPlay)
                {
                    var options = DemoSettings.Current.Copy(); options.mouseFacing = false; DemoSettings.Apply(options, false);
                    _movementOrigin = _combat.transform.position;
                    _keyboard = InputSystem.AddDevice<Keyboard>();
                    InputSystem.onAfterUpdate += InjectMovement;
                    InputSystem.QueueStateEvent(_keyboard, new KeyboardState(Key.W)); InputSystem.Update();
                    _movementUntil = Time.time + 0.5f; _stage = 10;
                }
                else if (_stage == 10 && Time.time > _movementUntil)
                {
                    var motor = _combat.GetComponent<ProjectEve.Gameplay.Player.PlayerMotor>();
                    Require(Vector3.Distance(_movementOrigin, _combat.transform.position) > 0.8f, "W does not move player: " + _combat.transform.position + " speed " + motor.Speed + " key " + _keyboard.wKey.isPressed);
                    Require(Vector3.Dot(_combat.transform.forward, motor.MovementDirection) > 0.95f, "Player does not face WASD direction");
                    InputSystem.QueueStateEvent(_keyboard, new KeyboardState()); InputSystem.Update();
                    _movementUntil = Time.time + 0.25f; _stage = 11;
                }
                else if (_stage == 11 && Time.time > _movementUntil)
                {
                    Require(_combat.GetComponent<ProjectEve.Gameplay.Player.PlayerMotor>().Speed < 0.1f, "Player does not brake after release");
                    InputSystem.onAfterUpdate -= InjectMovement; InputSystem.RemoveDevice(_keyboard); _keyboard = null;
                    Require(!_session.TryComplete(), "Exit allowed before weapon and enemy");
                    Require(!_combat.TryAttack(false), "Unarmed attack accepted");
                    GameObject.Find("OldIronSword").GetComponent<DemoInteractable>().Interact(_combat.gameObject);
                    Require(_combat.HasSword && !GameObject.Find("OldIronSword"), "Sword pickup failed");
                    Require(_combat.TryDodge(), "Dodge failed");
                    Require(!_health.TakeDamage(15f), "Dodge immunity failed");
                    Require(_combat.Stamina <= 70f, "Dodge did not consume stamina");
                    _stage = 2;
                }
                else if (_stage == 2 && !_combat.IsDodging)
                {
                    var enemy = GameObject.Find("CaveEnemy_Prototype");
                    var controller = _combat.GetComponent<CharacterController>();
                    controller.enabled = false;
                    _combat.transform.position = enemy.transform.position - Vector3.forward * 1.5f;
                    _combat.transform.rotation = Quaternion.identity;
                    controller.enabled = true;
                    _combat.GetComponent<ProjectEve.Gameplay.Player.PlayerMotor>().enabled = false;
                    enemy.GetComponent<CaveEnemy>().enabled = false;
                    _attackOrigin = _combat.transform.position;
                    var sample = _combat.GetComponentInChildren<AshenVoxelMotion>();
                    var skin = _combat.GetComponentInChildren<SkinnedMeshRenderer>();
                    Require(sample != null && skin.bones.Length == skin.sharedMesh.bindposes.Length, "Voxel skin/driver missing");
                    Require(_combat.Sword.name == "EquippedSword" && _combat.Sword.gameObject.activeSelf, "Voxel sword not equipped");
                    Require(_combat.TryAttack(true), "Heavy attack failed");
                    _stage++;
                }
                else if (_stage == 3 && !_combat.IsAttacking)
                {
                    Require(GameObject.Find("CaveEnemy_Prototype").GetComponent<Health>().Current == 20f, "Heavy attack damage mismatch");
                    Require(Vector3.Distance(_attackOrigin, _combat.transform.position) < .01f, "Attack displaces player root");
                    var visual = _combat.transform.Find("Visual");
                    var rightArm = visual.Find("Hips/Spine/Chest/RightShoulder/RightUpperArm");
                    Require(Quaternion.Angle(rightArm.localRotation, Quaternion.Euler(0,0,82)) < 35f, "Voxel attack arm did not recover");
                    Require(_combat.TryAttack(false), "Normal attack failed");
                    _stage++;
                }
                else if (_stage == 4 && !_combat.IsAttacking)
                {
                    Require(_session.EnemyDefeated, "Enemy defeat did not update objective");
                    Require(!_session.TryComplete(), "Exit allowed before soul pact");
                    var story = _session.GetComponent<StoryFlow>();
                    story.Rescue();
                    Require(_session.State == CaveDemoSession.DemoState.Dialogue && Time.timeScale == 0f
                        && !_combat.TryAttack(false), "Dialogue does not block combat");
                    _session.CancelDialogue();
                    Require(_session.StoryFlags == 0, "Cancelled rescue committed story");
                    story.Rescue();
                    while (_session.State == CaveDemoSession.DemoState.Dialogue) _session.AdvanceDialogue();
                    Require((_session.StoryFlags & StoryFlow.SoulPact) != 0, "Soul pact not committed");
                    Require(_session.TryComplete(), "Completed encounter cannot exit");
                    Require(!CaveDemoSession.CanPlay, "Completion must block controls");
                    Require(_session.HasSave && _session.LoadGame(), "Saved checkpoint cannot load");
                    _stage++;
                }
                else if (_stage == 5 && CaveDemoSession.Instance != null && CaveDemoSession.Instance != _session && CaveDemoSession.CanPlay)
                {
                    _session = CaveDemoSession.Instance;
                    Require(_session.PlayerName == "SmokePlayer" && _session.EnemyDefeated, "Name or objective not restored");
                    Require((_session.StoryFlags & StoryFlow.SoulPact) != 0, "Soul pact not restored");
                    Require(GameObject.Find("Player").GetComponent<PlayerCombat>().HasSword, "Weapon not restored");
                    Require(GameObject.Find("CaveEnemy_Prototype") == null, "Defeated enemy restored alive");
                    _session.Pause(); Require(Time.timeScale == 0f && !CaveDemoSession.CanPlay, "Pause failed");
                    _session.OpenSettings(); _session.CloseSettings();
                    Require(_session.State == CaveDemoSession.DemoState.Paused, "Settings return failed");
                    _session.Resume(); Require(Time.timeScale == 1f && CaveDemoSession.CanPlay, "Resume failed");
                    _session.Pause(); _session.OpenSettings();
                    var previous = DemoSettings.Current.Copy(); var options = previous.Copy();
                    options.masterVolume = 0.4f; options.ambienceVolume = 0.2f; options.effectsVolume = 0.3f; options.mouseFacing = true; options.vsync = false; options.frameLimit = 120; options.showControls = false;
                    _session.ApplySettings(options); DemoSettings.Load();
                    Require(Mathf.Approximately(AudioListener.volume, 0.4f) && DemoSettings.Current.mouseFacing && !DemoSettings.Current.showControls, "Settings did not persist");
                    Require(QualitySettings.vSyncCount == 0 && Application.targetFrameRate == 120, "Frame settings not applied");
                    var preview = options.Copy(); preview.width = 960; preview.height = 540; preview.displayMode = 0;
                    _session.ApplySettings(preview); Require(_session.DisplayPending, "Display confirmation missing");
                    _session.RevertDisplay(); Require(! _session.DisplayPending && DemoSettings.Current.width == options.width, "Display rollback failed");
                    _session.ApplySettings(preview); _session.KeepDisplay(); DemoSettings.Load();
                    Require(DemoSettings.Current.width == 960 && DemoSettings.Current.displayMode == 0, "Confirmed display not saved");
                    _session.ApplySettings(previous); if (_session.DisplayPending) _session.KeepDisplay(); _session.CloseSettings(); _session.Resume();
                    _session.StartChapterPrototype(); _stage = 6;
                }
                else if (_stage == 6 && CaveDemoSession.Instance != null && CaveDemoSession.Instance != _session && CaveDemoSession.CanPlay)
                {
                    _session = CaveDemoSession.Instance;
                    Require(_session.IsChapterOne && _session.PlayerName == "SmokePlayer", "Chapter entry failed");
                    _combat = GameObject.Find("Player").GetComponent<PlayerCombat>();
                    var area = UnityEngine.Object.FindFirstObjectByType<ChapterOneArea>();
                    _session.GetComponent<StoryFlow>().Camp(_combat.gameObject, area);
                    while (_session.State == CaveDemoSession.DemoState.Dialogue) _session.AdvanceDialogue();
                    Require((_session.StoryFlags & StoryFlow.CampLit) != 0, "Camp flag not saved");
                    Require(_combat.HasSword && !area.RestAtCamp(_combat.gameObject), "Camp completes before exploration");
                    Require(!area.OpenChest(), "Unsafe chest can open");
                    area.ExploreTrail();
                    GameObject.Find("ChapterEnemy_0").GetComponent<Health>().TakeDamage(100);
                    Require(area.DefeatedMask == 1 && ! _session.EnemyDefeated, "Chapter death corrupts cave objective");
                    Require(_session.SaveGame() && _session.LoadGame(), "Chapter partial checkpoint cannot load");
                    _stage = 7;
                }
                else if (_stage == 7 && CaveDemoSession.Instance != null && CaveDemoSession.Instance != _session && CaveDemoSession.CanPlay)
                {
                    _session = CaveDemoSession.Instance;
                    var area = UnityEngine.Object.FindFirstObjectByType<ChapterOneArea>();
                    Require(area.TrailExplored && area.DefeatedMask == 1 && GameObject.Find("ChapterEnemy_0") == null, "Chapter partial progress lost");
                    for (var index = 1; index < 4; index++) GameObject.Find("ChapterEnemy_" + index).GetComponent<Health>().TakeDamage(100);
                    Require(area.OpenChest() && area.Supplies == 5 && !area.OpenChest(), "Chest duplicate reward");
                    Require(area.RestAtCamp(GameObject.Find("Player")) && area.Completed && area.Supplies == 13, "Chapter reward/completion failed");
                    Require(!area.RestAtCamp(GameObject.Find("Player")) && area.Supplies == 13, "Repeated camp reward");
                    Require(_session.LoadGame(), "Completed chapter checkpoint cannot load"); _stage = 8;
                }
                else if (_stage == 8 && CaveDemoSession.Instance != null && CaveDemoSession.Instance != _session && CaveDemoSession.CanPlay)
                {
                    _session = CaveDemoSession.Instance; var area = UnityEngine.Object.FindFirstObjectByType<ChapterOneArea>();
                    Require(area.Completed && area.Supplies == 13 && area.DefeatedCount == 4 && GameObject.Find("ChapterChest") == null, "Chapter completion not restored");
                    var data = _session.CaptureSave(); data.version = 1; data.chapterOne = false; data.position = new Vector3(0, 1, -11); data.enemyDefeated = true;
                    System.IO.File.WriteAllText(_session.SavePath, JsonUtility.ToJson(data));
                    Require(_session.LoadGame(), "Version 1 cave save migration failed"); _stage = 9;
                }
                else if (_stage == 9 && CaveDemoSession.Instance != null && CaveDemoSession.Instance != _session && CaveDemoSession.CanPlay)
                {
                    _session = CaveDemoSession.Instance;
                    Require(!_session.IsChapterOne && _session.EnemyDefeated, "Old save enters incorrect chapter");
                    Debug.Log("PROJECT_EVE_SMOKE_OK: movement/UI/settings, attack root/armed recovery, chapter entry/exploration/chest/enemy progress/rewards/save restore, v1 migration");
                    EditorApplication.Exit(0);
                }
            }
            catch (Exception exception)
            {
                Debug.LogException(exception);
                EditorApplication.Exit(1);
            }
        }
        private static void Require(bool condition, string message)
        {
            if (!condition) throw new Exception(message);
        }
    }
}
