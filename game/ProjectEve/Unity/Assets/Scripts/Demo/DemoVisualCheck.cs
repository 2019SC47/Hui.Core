using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.UI;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class DemoVisualCheck : MonoBehaviour
    {
        private static int _storyRestore;
        private IEnumerator Start()
        {
            var arguments = Environment.GetCommandLineArgs();
            var storyIndex = Array.IndexOf(arguments, "-eveStoryCapture");
            if (storyIndex >= 0 && storyIndex + 1 < arguments.Length)
            {
                Application.runInBackground = true;
                yield return new WaitForSecondsRealtime(2f);
                yield return CaptureStory(arguments[storyIndex + 1]);
                yield break;
            }
            var companionIndex = Array.IndexOf(arguments, "-eveCompanionCapture");
            if (companionIndex >= 0 && companionIndex + 1 < arguments.Length)
            {
                yield return null;
                FindButton("角色样板").onClick.Invoke();
                yield break;
            }
            var chapterIndex = Array.IndexOf(arguments, "-eveChapterCapture");
            if (chapterIndex >= 0 && chapterIndex + 1 < arguments.Length)
            {
                Application.runInBackground = true;
                yield return new WaitForSecondsRealtime(2f);
                if (!CaveDemoSession.Instance.IsChapterOne)
                {
                    CaveDemoSession.Instance.StartChapterPrototype(); CaveDemoSession.Instance.Begin("旅人");
                    yield break;
                }
                yield return CaptureChapter(arguments[chapterIndex + 1]); yield break;
            }
            var index = Array.IndexOf(arguments, "-eveCapture");
            if (index < 0 || index + 1 >= arguments.Length) yield break;
            Application.runInBackground = true;
            var directory = arguments[index + 1];
            Directory.CreateDirectory(directory);
            yield return new WaitForSecondsRealtime(2f);
            yield return Capture(directory, "01-main-menu.png");
            var session = CaveDemoSession.Instance;
            session.NewGame();
            yield return new WaitForSecondsRealtime(0.5f);
            yield return Capture(directory, "02-name-entry.png");
            var field = session.GetComponentInChildren<InputField>(); field.text = "旅人";
            yield return new WaitForSecondsRealtime(0.2f);
            var begin = FindButton("开始旅程");
            if (!begin.interactable || begin.GetComponentInChildren<Text>().color.r < 0.8f) throw new InvalidOperationException("Journey button color did not update");
            yield return Capture(directory, "02a-name-valid.png");
            begin.onClick.Invoke();
            yield return new WaitForSecondsRealtime(4f);
            yield return Capture(directory, "03-gameplay.png");
            session.Pause();
            yield return new WaitForSecondsRealtime(0.5f);
            yield return Capture(directory, "04-pause.png");
            session.OpenSettings();
            yield return new WaitForSecondsRealtime(0.5f);
            yield return Capture(directory, "05-settings.png");
            FindButton("声音").onClick.Invoke(); yield return new WaitForSecondsRealtime(0.2f);
            yield return Capture(directory, "06-audio-settings.png");
            FindButton("操作").onClick.Invoke(); yield return new WaitForSecondsRealtime(0.2f);
            yield return Capture(directory, "07-controls-settings.png");
            FindButton("显示").onClick.Invoke();
            var previous = DemoSettings.Current.Copy(); var preview = previous.Copy(); preview.displayMode = previous.displayMode == 1 ? 0 : 1;
            session.ApplySettings(preview); yield return new WaitForSecondsRealtime(1f);
            if (!session.DisplayPending || Screen.fullScreenMode != DemoSettings.Mode(preview.displayMode)) throw new InvalidOperationException("Display mode switch failed");
            if (preview.displayMode == 0)
            {
                var native = DemoSettings.NativeResolution;
                if (Screen.width != native.x || Screen.height != native.y)
                    throw new InvalidOperationException($"Native fullscreen failed: {Screen.width}x{Screen.height}, expected {native}");
                Debug.Log($"PROJECT_EVE_NATIVE_FULLSCREEN_OK: {Screen.width}x{Screen.height}");
            }
            yield return Capture(directory, "08-display-confirmation.png");
            yield return new WaitForSecondsRealtime(15f);
            yield return new WaitForSecondsRealtime(0.3f);
            if (session.DisplayPending || DemoSettings.Current.displayMode != previous.displayMode || Screen.fullScreenMode != DemoSettings.Mode(previous.displayMode)) throw new InvalidOperationException("Display timeout rollback failed");
            yield return Capture(directory, "09-display-restored.png");
            Debug.Log("PROJECT_EVE_UI_REGRESSION_OK: name color, settings tabs, fullscreen switch and timeout rollback");
            Debug.Log("PROJECT_EVE_VISUAL_CAPTURE_OK");
            Application.Quit();
        }
        private static IEnumerator CaptureStory(string directory)
        {
            Directory.CreateDirectory(directory);
            var session = CaveDemoSession.Instance;
            var player = GameObject.Find("Player");
            if (_storyRestore == 1)
            {
                if (!session.IsChapterOne || session.StoryFlags != 7)
                    throw new InvalidOperationException("Story flags did not survive checkpoint");
                var legacy = session.CaptureSave(); legacy.version = 3; legacy.storyFlags = 0;
                File.WriteAllText(session.SavePath, JsonUtility.ToJson(legacy));
                _storyRestore = 2;
                session.LoadGame(); yield break;
            }
            if (_storyRestore == 2)
            {
                if (!session.IsChapterOne || session.StoryFlags != StoryFlow.SoulPact)
                    throw new InvalidOperationException("Legacy chapter save migration failed");
                Debug.Log("PROJECT_EVE_STORY_OK: rescue/cancel/dialogue/input gate/pact/camp/Varn/v4 restore/v3 migration");
                Application.Quit(); yield break;
            }
            var flow = session.GetComponent<StoryFlow>();
            if (!session.IsChapterOne)
            {
                session.NewGame(); session.Begin("灰烬");
                yield return new WaitForSecondsRealtime(4f);
                GameObject.Find("OldIronSword").GetComponent<DemoInteractable>().Interact(player);
                GameObject.Find("CaveEnemy_Prototype").GetComponent<ProjectEve.Gameplay.Combat.Health>().TakeDamage(100f);
                if (session.TryComplete()) throw new InvalidOperationException("Rescue gate failed");
                MoveForCapture(player, new Vector3(1.6f,1f,6));
                flow.Rescue();
                yield return Capture(directory,"01-celes-dialogue.png");
                if (Time.timeScale != 0f || CaveDemoSession.CanPlay) throw new InvalidOperationException("Dialogue pause failed");
                session.CancelDialogue();
                if (session.StoryFlags != 0) throw new InvalidOperationException("Cancel committed pact");
                flow.Rescue(); session.AdvanceDialogue();
                yield return Capture(directory,"02-ashen-dialogue.png");
                while (session.State == CaveDemoSession.DemoState.Dialogue) session.AdvanceDialogue();
                if (!GameObject.Find("Celes_Cave").GetComponent<CompanionSampleFollower>().enabled
                    || !session.TryComplete()) throw new InvalidOperationException("Rescue completion failed");
                yield return Capture(directory,"03-cave-exit.png");
                session.StartChapterPrototype(); yield break;
            }
            var area = FindFirstObjectByType<ChapterOneArea>();
            var fire = GameObject.Find("CampWarmLight").GetComponent<Light>();
            if (fire.enabled) throw new InvalidOperationException("New chapter camp already lit");
            flow.Camp(player,area);
            session.CancelDialogue();
            if (fire.enabled || (session.StoryFlags & StoryFlow.CampLit) != 0)
                throw new InvalidOperationException("Cancelled camp committed fire");
            flow.Camp(player,area);
            yield return Capture(directory,"04-camp-dialogue.png");
            while (session.State == CaveDemoSession.DemoState.Dialogue) session.AdvanceDialogue();
            if (!fire.enabled) throw new InvalidOperationException("Camp fire did not activate");
            flow.Varn();
            if (session.State == CaveDemoSession.DemoState.Dialogue) throw new InvalidOperationException("Varn rescue ignored alive enemies");
            for (var index = 2; index < 4; index++)
                GameObject.Find("ChapterEnemy_" + index).GetComponent<ProjectEve.Gameplay.Combat.Health>().TakeDamage(100f);
            flow.Varn();
            yield return Capture(directory,"05-varn-dialogue.png");
            while (session.State == CaveDemoSession.DemoState.Dialogue) session.AdvanceDialogue();
            yield return Capture(directory,"06-night-camp.png");
            MoveForCapture(player,new Vector3(11,1,18));
            yield return new WaitForSecondsRealtime(.5f);
            yield return Capture(directory,"07-ruins-gate.png");
            if (session.StoryFlags != 7 || !session.SaveGame()) throw new InvalidOperationException("Story checkpoint failed");
            _storyRestore = 1; session.LoadGame();
        }
        private static Button FindButton(string name)
        {
            foreach (var button in CaveDemoSession.Instance.GetComponentsInChildren<Button>()) if (button.name == name) return button;
            throw new InvalidOperationException("Missing UI button: " + name);
        }
        private static IEnumerator CaptureChapter(string directory)
        {
            Directory.CreateDirectory(directory);
            var session = CaveDemoSession.Instance;
            var player = GameObject.Find("Player"); var combat = player.GetComponent<ProjectEve.Gameplay.Combat.PlayerCombat>();
            var motor = player.GetComponent<ProjectEve.Gameplay.Player.PlayerMotor>(); motor.enabled = false;
            foreach (var enemy in FindObjectsByType<ProjectEve.Gameplay.Combat.CaveEnemy>(FindObjectsSortMode.None)) enemy.enabled = false;
            yield return Capture(directory, "01-chapter-camp.png");
            var origin = player.transform.position; combat.TryAttack(true);
            var companion = FindFirstObjectByType<CompanionSampleFollower>();
            if (companion == null || companion.motion.face.sharedMesh.blendShapeCount != 3) throw new InvalidOperationException("Companion model is missing from chapter");
            var companionOrigin = companion.transform.position;
            foreach (var frame in new[] { "02-windup.png", "03-swing.png", "04-follow-through.png", "05-armed-recovery.png" })
            {
                yield return new WaitForSecondsRealtime(.23f);
                yield return Capture(directory, frame);
            }
            if ((player.transform.position - origin).sqrMagnitude > .001f) throw new InvalidOperationException("Attack moved player root");
            var trail = combat.GetComponentInChildren<TrailRenderer>(true);
            if (trail == null || trail.sharedMaterial.shader.name != "Sprites/Default")
                throw new InvalidOperationException("Sword trail or VFX shader missing");
            var area = FindFirstObjectByType<ChapterOneArea>();
            MoveForCapture(player, new Vector3(-2, 1, 1));
            yield return new WaitForSecondsRealtime(2f);
            if (Vector3.Distance(companionOrigin, companion.transform.position) < 2 || companion.motion.pose != CompanionSampleMotion.StudyPose.Walk)
                throw new InvalidOperationException("Companion follow/walk failed");
            Debug.Log("PROJECT_EVE_COMPANION_FOLLOW_OK");
            var opponent = GameObject.Find("ChapterEnemy_0").GetComponent<ProjectEve.Gameplay.Combat.CaveEnemy>();
            player.transform.rotation = Quaternion.LookRotation(opponent.transform.position - player.transform.position);
            var enemyHealth = opponent.GetComponent<ProjectEve.Gameplay.Combat.Health>();
            var beforeHit = enemyHealth.Current;
            combat.TryAttack(false);
            yield return new WaitForSeconds(.19f);
            yield return Capture(directory, "06a-sword-trail.png");
            yield return new WaitForSeconds(.1f);
            if (enemyHealth.Current >= beforeHit) throw new InvalidOperationException("Presented attack did not hit");
            opponent.enabled = true;
            var warningDeadline = Time.realtimeSinceStartup + 3f;
            while (!opponent.IsWindingUp && Time.realtimeSinceStartup < warningDeadline) yield return null;
            if (!opponent.IsWindingUp) throw new InvalidOperationException("Enemy warning never started");
            yield return null;
            if (!opponent.transform.Find("EnemyAttackSector").GetComponent<MeshRenderer>().enabled)
                throw new InvalidOperationException("Enemy warning not visible during windup");
            yield return Capture(directory, "06b-enemy-warning.png");
            opponent.enabled = false;
            Debug.Log("PROJECT_EVE_COMBAT_PRESENTATION_OK: trail material, impact damage, windup sector");
            yield return new WaitForSecondsRealtime(.3f); yield return Capture(directory, "06-trail-encounter.png");
            area.ExploreTrail(); MoveForCapture(player, new Vector3(11, 1, 15));
            yield return new WaitForSecondsRealtime(.3f); yield return Capture(directory, "07-chest-encounter.png");
            foreach (var enemy in FindObjectsByType<ProjectEve.Gameplay.Combat.CaveEnemy>(FindObjectsSortMode.None)) enemy.GetComponent<ProjectEve.Gameplay.Combat.Health>().TakeDamage(100);
            if (!area.OpenChest()) throw new InvalidOperationException("Chapter chest failed");
            MoveForCapture(player, new Vector3(-8, 1, -12)); area.RestAtCamp(player);
            yield return new WaitForSecondsRealtime(.3f); yield return Capture(directory, "08-chapter-complete.png");
            session.Resume();
            Camera.main.GetComponent<ProjectEve.Gameplay.CameraSystem.IsometricCameraFollow>().enabled = false;
            Camera.main.transform.position = new Vector3(-29, 46, -35); Camera.main.transform.LookAt(Vector3.zero);
            yield return Capture(directory, "09-area-overview.png");
            Debug.Log("PROJECT_EVE_CHAPTER_VISUAL_OK: camp/attack/trail/chest/completion, player root stationary");
            Application.Quit();
        }
        private static void MoveForCapture(GameObject player, Vector3 position)
        {
            var controller = player.GetComponent<CharacterController>(); controller.enabled = false; player.transform.position = position; controller.enabled = true;
            Camera.main.GetComponent<ProjectEve.Gameplay.CameraSystem.IsometricCameraFollow>().SetTarget(player.transform);
        }
        private static IEnumerator Capture(string directory, string name)
        {
            yield return new WaitForEndOfFrame();
            var camera = Camera.main;
            var canvas = CaveDemoSession.Instance.GetComponentInChildren<Canvas>();
            var width = Screen.width; var height = Screen.height;
            var target = new RenderTexture(width, height, 24);
            target.antiAliasing = Mathf.Max(1, QualitySettings.antiAliasing);
            camera.targetTexture = target;
            canvas.renderMode = RenderMode.ScreenSpaceCamera;
            canvas.worldCamera = camera; canvas.planeDistance = 1f;
            Canvas.ForceUpdateCanvases();
            camera.Render();
            var previous = RenderTexture.active;
            RenderTexture.active = target;
            var texture = new Texture2D(width, height, TextureFormat.RGB24, false);
            texture.ReadPixels(new Rect(0, 0, width, height), 0, 0); texture.Apply();
            File.WriteAllBytes(Path.Combine(directory, name), texture.EncodeToPNG());
            RenderTexture.active = previous; camera.targetTexture = null;
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            target.Release(); Destroy(target);
            Destroy(texture);
        }
    }
}
