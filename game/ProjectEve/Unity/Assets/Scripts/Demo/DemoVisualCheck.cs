using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.UI;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class DemoVisualCheck : MonoBehaviour
    {
        private IEnumerator Start()
        {
            var arguments = Environment.GetCommandLineArgs();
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
            yield return Capture(directory, "08-display-confirmation.png");
            yield return new WaitForSecondsRealtime(15f);
            yield return new WaitForSecondsRealtime(0.3f);
            if (session.DisplayPending || DemoSettings.Current.displayMode != previous.displayMode || Screen.fullScreenMode != DemoSettings.Mode(previous.displayMode)) throw new InvalidOperationException("Display timeout rollback failed");
            yield return Capture(directory, "09-display-restored.png");
            Debug.Log("PROJECT_EVE_UI_REGRESSION_OK: name color, settings tabs, fullscreen switch and timeout rollback");
            Debug.Log("PROJECT_EVE_VISUAL_CAPTURE_OK");
            Application.Quit();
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
            foreach (var frame in new[] { "02-windup.png", "03-swing.png", "04-follow-through.png", "05-armed-recovery.png" })
            {
                yield return new WaitForSecondsRealtime(.23f);
                yield return Capture(directory, frame);
            }
            if ((player.transform.position - origin).sqrMagnitude > .001f) throw new InvalidOperationException("Attack moved player root");
            var area = FindFirstObjectByType<ChapterOneArea>();
            MoveForCapture(player, new Vector3(-2, 1, 1));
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
