using System.IO;
using ProjectEve.Gameplay.CameraSystem;
using ProjectEve.Gameplay.Interaction;
using ProjectEve.Gameplay.Player;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ProjectEve.EditorTools
{
    public static class M1PrototypeBuilder
    {
        private const string SceneDirectory = "Assets/Scenes";
        private const string ScenePath = SceneDirectory + "/00_CavePrototype.unity";
        private const string MaterialDirectory = "Assets/Materials/Prototype";

        [MenuItem("Project Eve/Build M1 Cave Prototype")]
        public static void Build()
        {
            EnsureDirectory(SceneDirectory);
            EnsureDirectory(MaterialDirectory);

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var player = CreatePlayer();
            CreateCamera(player);
            CreateLighting();
            CreateCave();
            CreateInteractionPoint();
            CreateCompanionPlaceholder();

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(ScenePath, true)
            };

            Selection.activeGameObject = player;
            Debug.Log($"Project Eve M1 prototype created: {ScenePath}");
        }

        private static GameObject CreatePlayer()
        {
            var player = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            player.name = "Player";
            player.transform.position = new Vector3(0f, 1f, -11f);
            Object.DestroyImmediate(player.GetComponent<CapsuleCollider>());

            var controller = player.AddComponent<CharacterController>();
            controller.height = 2f;
            controller.radius = 0.45f;
            controller.center = Vector3.zero;

            player.AddComponent<PlayerMotor>();
            player.AddComponent<PlayerInteractor>();
            player.GetComponent<Renderer>().sharedMaterial = GetOrCreateMaterial("PlayerPrototype", new Color(0.22f, 0.44f, 0.75f));

            return player;
        }

        private static void CreateCamera(GameObject player)
        {
            var cameraObject = new GameObject("Main Camera");
            cameraObject.tag = "MainCamera";

            var camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 42f;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 250f;
            cameraObject.AddComponent<AudioListener>();

            var follow = cameraObject.AddComponent<IsometricCameraFollow>();
            follow.SetTarget(player.transform);
            player.GetComponent<PlayerMotor>().SetMovementCamera(camera);
        }

        private static void CreateLighting()
        {
            var lightObject = new GameObject("Moonlight");
            var light = lightObject.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1.1f;
            lightObject.transform.rotation = Quaternion.Euler(48f, -28f, 0f);

            RenderSettings.ambientLight = new Color(0.17f, 0.19f, 0.24f);
        }

        private static void CreateCave()
        {
            var rock = GetOrCreateMaterial("CaveRock", new Color(0.19f, 0.20f, 0.22f));
            var ground = GetOrCreateMaterial("CaveGround", new Color(0.24f, 0.23f, 0.21f));

            CreateBlock("Ground", new Vector3(0f, -0.5f, 0f), new Vector3(12f, 1f, 30f), ground);

            CreateBlock("WestWall", new Vector3(-6f, 2.5f, -2f), new Vector3(2.5f, 6f, 28f), rock);
            CreateBlock("EastWall", new Vector3(6f, 2.5f, -2f), new Vector3(2.5f, 6f, 28f), rock);
            CreateBlock("RearWall", new Vector3(0f, 2.5f, -15f), new Vector3(12f, 6f, 2f), rock);

            CreateBlock("BendWest", new Vector3(-3.5f, 2f, 8f), new Vector3(5f, 5f, 4f), rock);
            CreateBlock("BendEast", new Vector3(4.5f, 2f, 12f), new Vector3(4f, 5f, 5f), rock);

            var exitMarker = GameObject.CreatePrimitive(PrimitiveType.Cube);
            exitMarker.name = "CaveExitMarker";
            exitMarker.transform.position = new Vector3(0f, 0.05f, 14f);
            exitMarker.transform.localScale = new Vector3(4f, 0.1f, 1f);
            exitMarker.GetComponent<Renderer>().sharedMaterial = GetOrCreateMaterial("ExitMarker", new Color(0.72f, 0.65f, 0.42f));
        }

        private static void CreateInteractionPoint()
        {
            var marker = GameObject.CreatePrimitive(PrimitiveType.Cube);
            marker.name = "CarvedStone";
            marker.transform.position = new Vector3(-2f, 0.75f, -3f);
            marker.transform.localScale = new Vector3(1.2f, 1.5f, 0.4f);
            marker.GetComponent<Renderer>().sharedMaterial = GetOrCreateMaterial("CarvedStone", new Color(0.34f, 0.31f, 0.27f));
            marker.AddComponent<PrototypeInteractable>();
        }

        private static void CreateCompanionPlaceholder()
        {
            var companion = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            companion.name = "Companion_FixedAppearance_Placeholder";
            companion.transform.position = new Vector3(2f, 1f, 18f);
            companion.GetComponent<Renderer>().sharedMaterial = GetOrCreateMaterial("CompanionPrototype", new Color(0.58f, 0.20f, 0.16f));
        }

        private static GameObject CreateBlock(string name, Vector3 position, Vector3 scale, Material material)
        {
            var block = GameObject.CreatePrimitive(PrimitiveType.Cube);
            block.name = name;
            block.transform.position = position;
            block.transform.localScale = scale;
            block.GetComponent<Renderer>().sharedMaterial = material;
            return block;
        }

        private static Material GetOrCreateMaterial(string name, Color color)
        {
            var path = $"{MaterialDirectory}/{name}.mat";
            var existing = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (existing != null)
            {
                return existing;
            }

            var shader = Shader.Find("Standard");
            var material = new Material(shader)
            {
                name = name,
                color = color
            };

            AssetDatabase.CreateAsset(material, path);
            return material;
        }

        private static void EnsureDirectory(string path)
        {
            if (AssetDatabase.IsValidFolder(path))
            {
                return;
            }

            Directory.CreateDirectory(path);
            AssetDatabase.Refresh();
        }
    }
}
