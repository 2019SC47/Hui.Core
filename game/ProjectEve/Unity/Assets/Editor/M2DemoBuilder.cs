using System.IO;
using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Demo;
using ProjectEve.Gameplay.Interaction;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace ProjectEve.EditorTools
{
    public static class M2DemoBuilder
    {
        public const string ScenePath = "Assets/Scenes/01_CaveDemo.unity";
        [MenuItem("Project Eve/Build M2 Cave Demo")]
        public static void Build()
        {
            AshenVoxelBuilder.Build();
            CompanionSampleBuilder.Build();
            M1PrototypeBuilder.Build();
            Object.DestroyImmediate(GameObject.Find("Companion_FixedAppearance_Placeholder"));
            var player = GameObject.Find("Player");
            player.AddComponent<Health>();
            var combat = player.AddComponent<PlayerCombat>();
            var blade = Primitive("EquippedOldSword", PrimitiveType.Cube, Vector3.zero, new Vector3(0.12f, 0.12f, 1.2f), new Color(0.65f, 0.64f, 0.58f));
            Object.DestroyImmediate(blade.GetComponent<Collider>());
            blade.transform.SetParent(player.transform, false);
            blade.transform.localPosition = new Vector3(0.6f, 0f, 0.65f);
            combat.SetSword(blade.transform);
            CreateInteractable("OldIronSword", new Vector3(1.5f, 0.35f, -8f), new Vector3(0.2f, 0.2f, 1.4f), DemoInteractable.InteractionKind.Sword);
            var inscription = GameObject.Find("CarvedStone");
            Object.DestroyImmediate(inscription.GetComponent<PrototypeInteractable>());
            inscription.AddComponent<DemoInteractable>().Configure(DemoInteractable.InteractionKind.Inscription);
            var enemy = Primitive("CaveEnemy_Prototype", PrimitiveType.Capsule, new Vector3(0f, 1f, 2f), Vector3.one, new Color(0.56f, 0.25f, 0.18f));
            Object.DestroyImmediate(enemy.GetComponent<Collider>());
            var controller = enemy.AddComponent<CharacterController>();
            controller.height = 2f;
            controller.radius = 0.45f;
            enemy.AddComponent<Health>().Configure(65f);
            enemy.AddComponent<CaveEnemy>().Configure(player.transform, enemy.GetComponent<Renderer>());
            enemy.AddComponent<EnemyAttackWarning>();
            foreach (var wallName in new[] { "WestWall", "EastWall", "RearWall", "BendWest", "BendEast" })
            {
                var wall = GameObject.Find(wallName);
                var size = wall.transform.localScale;
                size.y = 1.6f;
                wall.transform.localScale = size;
                var position = wall.transform.position;
                position.y = 0.8f;
                wall.transform.position = position;
            }
            Primitive("OutsideGround", PrimitiveType.Cube, new Vector3(0f, -0.5f, 19f), new Vector3(12f, 1f, 10f), new Color(0.29f, 0.34f, 0.29f));
            CreateInteractable("CaveExit", new Vector3(0f, 0.15f, 17f), new Vector3(3f, 0.3f, 1f), DemoInteractable.InteractionKind.Exit);
            var lightObject = new GameObject("ExitLight");
            lightObject.transform.position = new Vector3(0f, 3f, 15f);
            var light = lightObject.AddComponent<Light>();
            light.type = LightType.Point;
            light.range = 12f;
            light.intensity = 3f;
            light.color = new Color(0.9f, 0.83f, 0.6f);
            var session = new GameObject("CaveDemoSession").AddComponent<CaveDemoSession>();
            session.Configure(player, AssetDatabase.LoadAssetAtPath<Font>("Assets/Resources/Fonts/NotoSansCJKsc-Regular.otf"),
                AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Art/Portraits/MalePortrait.png"));
            new GameObject("CaveAmbience").AddComponent<CaveAmbience>();
            CaveVisualBuilder.Build();
            ProtagonistVisualBuilder.Replace(player, combat);
            player.AddComponent<CombatPresentation>();
            StorySceneBuilder.Cave(player, session);
            session.gameObject.AddComponent<DemoVisualCheck>();
            session.gameObject.AddComponent<ModRuntimeCheck>();
            var settings = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);
            settings.FindProperty("activeInputHandler").intValue = 2;
            settings.ApplyModifiedPropertiesWithoutUndo();
            PlayerSettings.productName = "Project Eve Demo";
            PlayerSettings.companyName = "ProjectEve";
            PlayerSettings.defaultScreenWidth = 1280;
            PlayerSettings.defaultScreenHeight = 720;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            EditorSceneManager.SaveScene(EditorSceneManager.GetActiveScene(), ScenePath);
            ChapterOneBuilder.Build();
            Selection.activeObject = null;
            EditorSceneManager.OpenScene(ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true), new EditorBuildSettingsScene(ChapterOneBuilder.ScenePath, true), new EditorBuildSettingsScene(CompanionSampleBuilder.ScenePath, true) };
            AssetDatabase.SaveAssets();
            Debug.Log("PROJECT_EVE_M2_SCENE_READY");
        }
        [MenuItem("Project Eve/Build Windows Demo")]
        public static void BuildWindows()
        {
            Build();
            Directory.CreateDirectory("Builds/Windows");
            var report = BuildPipeline.BuildPlayer(new[] { ScenePath, ChapterOneBuilder.ScenePath, CompanionSampleBuilder.ScenePath }, "Builds/Windows/ProjectEve.exe", BuildTarget.StandaloneWindows64, BuildOptions.None);
            if (report.summary.result != BuildResult.Succeeded) throw new System.InvalidOperationException("Demo build failed: " + report.summary.result);
            foreach (var source in Directory.GetFiles("ModExamples", "*", SearchOption.AllDirectories))
            {
                var target = Path.Combine("Builds/Windows/Mods", Path.GetRelativePath("ModExamples", source));
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                if (!File.Exists(target)) File.Copy(source, target);
            }
            Debug.Log("PROJECT_EVE_WINDOWS_BUILD_OK");
        }
        private static void CreateInteractable(string name, Vector3 position, Vector3 size, DemoInteractable.InteractionKind kind)
        {
            var item = Primitive(name, PrimitiveType.Cube, position, size, new Color(0.75f, 0.66f, 0.42f));
            item.GetComponent<Collider>().isTrigger = true;
            item.AddComponent<DemoInteractable>().Configure(kind);
        }
        private static GameObject Primitive(string name, PrimitiveType shape, Vector3 position, Vector3 scale, Color color)
        {
            var item = GameObject.CreatePrimitive(shape);
            item.name = name;
            item.transform.position = position;
            item.transform.localScale = scale;
            var materialPath = "Assets/Materials/Prototype/" + name + ".mat";
            var material = AssetDatabase.LoadAssetAtPath<Material>(materialPath);
            if (material == null)
            {
                material = new Material(Shader.Find("Standard")) { color = color };
                AssetDatabase.CreateAsset(material, materialPath);
            }
            item.GetComponent<Renderer>().sharedMaterial = material;
            return item;
        }
    }
}
