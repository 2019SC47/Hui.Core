using System;
using System.Collections;
using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Mods;
using ProjectEve.Gameplay.Player;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class ModRuntimeCheck : MonoBehaviour
    {
        private static int _stage;
        private IEnumerator Start()
        {
            if (!Array.Exists(Environment.GetCommandLineArgs(), value => value == "-eveModCheck")) yield break;
            Application.runInBackground = true;
            yield return new WaitForSecondsRealtime(1f);
            var session = CaveDemoSession.Instance;
            Require(ModRegistry.Current.Loaded.Count == 1, "Training mod not loaded");
            Require(GameObject.Find("Player").GetComponent<PlayerMotor>().MoveSpeed == 7f, "Player mod speed not applied");
            var skinApplied = false;
            foreach (var renderer in GameObject.Find("Player").GetComponentsInChildren<Renderer>())
                if (renderer.sharedMaterial != null && renderer.sharedMaterial.mainTexture != null && renderer.sharedMaterial.mainTexture.name == "Mod_player-skin") skinApplied = true;
            Require(skinApplied, "Mod skin texture not applied");
            if (_stage == 0)
            {
                Require(GameObject.Find("CaveEnemy_Prototype").GetComponent<Health>().Maximum == 40f, "Enemy mod health not applied");
                _stage = 1; session.StartChapterPrototype(); session.Begin("ModTester"); yield break;
            }
            var area = FindFirstObjectByType<ChapterOneArea>();
            if (_stage == 1)
            {
                area.ExploreTrail();
                foreach (var enemy in FindObjectsByType<CaveEnemy>(FindObjectsSortMode.None)) { Require(enemy.GetComponent<Health>().Maximum == 40f, "Chapter mod enemy health not applied"); enemy.GetComponent<Health>().TakeDamage(100); }
                Require(area.OpenChest() && area.Supplies == 10, "Chest mod reward not applied");
                Require(area.RestAtCamp(GameObject.Find("Player")) && area.Supplies == 25, "Completion mod reward not applied");
                _stage = 2; Require(session.LoadGame(), "Mod reward checkpoint rejected"); yield break;
            }
            Require(area.Completed && area.Supplies == 25 && area.AwardedChest == 10 && area.AwardedCompletion == 15, "Mod reward checkpoint changed");
            Debug.Log("PROJECT_EVE_MOD_RUNTIME_OK: installed mod, movement speed, enemy health, skin texture, chapter rewards and save/load");
            Application.Quit();
        }
        private static void Require(bool value, string message) { if (!value) throw new InvalidOperationException(message); }
    }
}
