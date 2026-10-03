using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace ProjectEve.EditorTools
{
    public static class CaveVisualBuilder
    {
        private const string CavePath = "Assets/ThirdParty/Kenney/Cave/Models/FBX format/";
        public static void Build()
        {
            var root = new GameObject("CaveArt_Kenney").transform;
            var rock = Material("CaveStone", new Color(0.48f, 0.56f, 0.59f), "Assets/ThirdParty/Kenney/Cave/Models/Textures/variation-a.png");
            foreach (var name in new[] { "Ground", "WestWall", "EastWall", "RearWall", "BendWest", "BendEast", "CaveExitMarker" })
                GameObject.Find(name).GetComponent<Renderer>().enabled = false;
            for (var z = -12; z <= 12; z += 4)
            {
                for (var x = -4; x <= 4; x += 4)
                {
                    Place("template-floor-detail", root, new Vector3(x, 0.015f, z), Vector3.one, 0, rock);
                }
                Place("template-wall", root, new Vector3(-4.8f, 0, z), new Vector3(1, 0.28f, 1), 90, rock);
                Place(z % 8 == 0 ? "template-wall-detail-a" : "template-wall", root, new Vector3(4.8f, 0, z), new Vector3(1, 0.75f, 1), -90, rock);
            }
            for (var x = -4; x <= 4; x += 4) Place("template-wall", root, new Vector3(x, 0, -14f), new Vector3(1, 0.28f, 1), 0, rock);
            Place("template-detail", root, new Vector3(-3.6f, 0, 6.5f), new Vector3(0.7f, 0.65f, 0.7f), 30, rock);
            Place("template-detail", root, new Vector3(3.7f, 0, 10f), new Vector3(0.7f, 0.65f, 0.7f), -30, rock);
            GameObject.Find("BendWest").transform.position = new Vector3(-3.6f, 0.8f, 6.5f);
            GameObject.Find("BendWest").transform.localScale = new Vector3(2.2f, 1.6f, 2.2f);
            GameObject.Find("BendEast").transform.position = new Vector3(3.7f, 0.8f, 10f);
            GameObject.Find("BendEast").transform.localScale = new Vector3(2.2f, 1.6f, 2.2f);
            for (var z = -10; z <= 12; z += 6)
                Place("template-detail", root, new Vector3(4.1f, 0, z), new Vector3(0.4f, 0.32f, 0.4f), z * 19, rock);
            for (var z = -7; z <= 11; z += 9) Torch(new Vector3(3.6f, 1.6f, z), root);
            Torch(new Vector3(-3.6f, 1.3f, -11f), root);
            var inscription = GameObject.Find("CarvedStone");
            inscription.GetComponent<Renderer>().enabled = false;
            Place("template-detail", inscription.transform, new Vector3(-2f, 0, -3f), new Vector3(0.38f, 0.37f, 0.38f), 20, rock);
            RenderSettings.ambientLight = new Color(0.25f, 0.32f, 0.39f);
            RenderSettings.fog = true; RenderSettings.fogColor = new Color(0.045f, 0.08f, 0.1f);
            RenderSettings.fogMode = FogMode.Linear; RenderSettings.fogStartDistance = 22f; RenderSettings.fogEndDistance = 50f;
            var moon = GameObject.Find("Moonlight").GetComponent<Light>();
            moon.intensity = 0.8f; moon.color = new Color(0.6f, 0.75f, 0.88f); moon.shadows = LightShadows.Soft;
            QualitySettings.shadowDistance = 45f; QualitySettings.antiAliasing = 4;
            Camera.main.clearFlags = CameraClearFlags.SolidColor; Camera.main.backgroundColor = RenderSettings.fogColor;
            Camera.main.fieldOfView = 46f;
            var enemy = GameObject.Find("CaveEnemy_Prototype");
            var modelPath = "Assets/ThirdParty/Quaternius/Monsters/Skeleton.fbx";
            if (AssetDatabase.LoadAssetAtPath<GameObject>(modelPath) != null)
            {
                var visual = Actor(modelPath, enemy, 1.85f);
                enemy.GetComponent<Renderer>().enabled = false;
                enemy.GetComponent<ProjectEve.Gameplay.Combat.CaveEnemy>().Configure(GameObject.Find("Player").transform, visual.GetComponentInChildren<Renderer>());
            }
            var playerPath = "Assets/ThirdParty/Quaternius/Characters/Warrior.fbx";
            if (AssetDatabase.LoadAssetAtPath<GameObject>(playerPath) != null)
            {
                var visual = Actor(playerPath, GameObject.Find("Player"), 1.85f);
                var skin = Material("Warrior", Color.white, "Assets/ThirdParty/Quaternius/Characters/Textures/Warrior_Texture.png");
                foreach (var renderer in visual.GetComponentsInChildren<Renderer>())
                {
                    Debug.Log("EVE_PLAYER_MESH " + renderer.name);
                    if (renderer.name.ToLowerInvariant().Contains("sword"))
                    {
                        renderer.sharedMaterial = Material("OldIronSword", Color.white, "Assets/ThirdParty/Quaternius/Weapons/Warrior_Sword_Texture.png");
                        GameObject.Find("Player").GetComponent<ProjectEve.Gameplay.Combat.PlayerCombat>().SetSword(renderer.transform, true);
                    }
                    else renderer.sharedMaterial = skin;
                }
                GameObject.Find("Player").GetComponent<Renderer>().enabled = false;
                Object.DestroyImmediate(GameObject.Find("EquippedOldSword"));
                Sword(GameObject.Find("OldIronSword"));
            }
            foreach (var guid in AssetDatabase.FindAssets("t:Model", new[] { "Assets/ThirdParty/Quaternius" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(path))
                    if (asset is AnimationClip clip) Debug.Log("EVE_CLIP " + path + " : " + clip.name + " " + clip.length);
            }
        }
        public static GameObject Actor(string path, GameObject parent, float height)
        {
            var importer = (ModelImporter)AssetImporter.GetAtPath(path);
            if (importer.clipAnimations.Length == 0)
            {
                var clips = importer.defaultClipAnimations;
                foreach (var clip in clips) clip.loopTime = clip.name.ToLowerInvariant().Contains("idle") || clip.name.ToLowerInvariant().Contains("run");
                importer.clipAnimations = clips;
                importer.SaveAndReimport();
            }
            var actor = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(path));
            actor.name = "Visual";
            var renderers = actor.GetComponentsInChildren<Renderer>();
            var bounds = renderers[0].bounds;
            foreach (var renderer in renderers) bounds.Encapsulate(renderer.bounds);
            actor.transform.SetParent(parent.transform, false);
            var scale = height / bounds.size.y;
            actor.transform.localScale = Vector3.one * scale;
            actor.transform.localPosition = new Vector3(0, -1f - bounds.min.y * scale, 0);
            Debug.Log("EVE_ACTOR " + path + " size " + bounds.size);
            var controllerPath = "Assets/Materials/Demo/" + parent.name + ".controller";
            var controller = AssetDatabase.LoadAssetAtPath<AnimatorController>(controllerPath);
            if (controller == null) controller = AnimatorController.CreateAnimatorControllerAtPath(controllerPath);
            var machine = controller.layers[0].stateMachine;
            foreach (var state in machine.states) machine.RemoveState(state.state);
            foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(controllerPath))
                if (asset is BlendTree) Object.DestroyImmediate(asset, true);
            foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(path))
            {
                if (!(asset is AnimationClip clip) || clip.name.StartsWith("__preview__")) continue;
                var name = clip.name.ToLowerInvariant();
                var stateName = name.EndsWith("|idle") || name.EndsWith("_idle") ? "Idle"
                    : name.EndsWith("|run") || name.EndsWith("_running") ? "Run"
                    : name.EndsWith("|sword_attack") || name.EndsWith("_attack") ? "Attack"
                    : name.EndsWith("|roll") ? "Roll" : null;
                if (stateName == null) continue;
                var alreadyAdded = false;
                foreach (var entry in machine.states) if (entry.state.name == stateName) alreadyAdded = true;
                if (alreadyAdded) continue;
                var state = machine.AddState(stateName); state.motion = clip;
                if (stateName == "Idle") machine.defaultState = state;
            }
            var animator = actor.GetComponent<Animator>();
            if (parent.GetComponent<ProjectEve.Gameplay.Player.PlayerMotor>() != null)
            {
                if (!System.Array.Exists(controller.parameters, parameter => parameter.name == "Speed")) controller.AddParameter("Speed", AnimatorControllerParameterType.Float);
                Motion idle = null, run = null;
                foreach (var entry in machine.states) { if (entry.state.name == "Idle") idle = entry.state.motion; if (entry.state.name == "Run") run = entry.state.motion; }
                var tree = new BlendTree { name = "Locomotion", blendParameter = "Speed", useAutomaticThresholds = false };
                AssetDatabase.AddObjectToAsset(tree, controller);
                tree.AddChild(idle, 0f); tree.AddChild(run, 1f);
                var locomotion = machine.AddState("Locomotion"); locomotion.motion = tree; machine.defaultState = locomotion;
                AnimationClip armedIdle = null, armedRun = null;
                foreach (var asset in AssetDatabase.LoadAllAssetsAtPath(path))
                    if (asset is AnimationClip clip && !clip.name.StartsWith("__preview__"))
                    {
                        if (clip.name.EndsWith("|Idle_Weapon")) armedIdle = clip;
                        if (clip.name.EndsWith("|Run_Weapon")) armedRun = clip;
                    }
                var armedTree = new BlendTree { name = "ArmedLocomotion", blendParameter = "Speed", useAutomaticThresholds = false };
                AssetDatabase.AddObjectToAsset(armedTree, controller);
                armedTree.AddChild(armedIdle != null ? armedIdle : idle, 0f); armedTree.AddChild(armedRun != null ? armedRun : run, 1f);
                machine.AddState("ArmedLocomotion").motion = armedTree;
                if (!System.Array.Exists(controller.parameters, parameter => parameter.name == "AttackRate")) controller.AddParameter("AttackRate", AnimatorControllerParameterType.Float);
                foreach (var entry in machine.states)
                    if (entry.state.name == "Attack") { entry.state.speedParameter = "AttackRate"; entry.state.speedParameterActive = true; }
            }
            if (animator == null) animator = actor.AddComponent<Animator>();
            animator.runtimeAnimatorController = controller; animator.applyRootMotion = false;
            var motion = actor.AddComponent<ProjectEve.Gameplay.Demo.ActorMotion>();
            foreach (var entry in machine.states)
                if (entry.state.name == "Attack") motion.ConfigureAttackLength(entry.state.motion.averageDuration);
            return actor;
        }
        private static GameObject Place(string name, Transform root, Vector3 position, Vector3 scale, float rotation, Material material)
        {
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(CavePath + name + ".fbx");
            if (model == null) throw new System.InvalidOperationException("Missing cave model: " + name);
            var item = (GameObject)PrefabUtility.InstantiatePrefab(model);
            item.transform.SetParent(root, true); item.transform.position = position; item.transform.localScale = scale;
            item.transform.rotation = Quaternion.Euler(0, rotation, 0);
            foreach (var renderer in item.GetComponentsInChildren<Renderer>())
            {
                var materials = renderer.sharedMaterials;
                for (var index = 0; index < materials.Length; index++) materials[index] = material;
                renderer.sharedMaterials = materials;
            }
            return item;
        }
        private static Material Material(string name, Color color, string texture = null)
        {
            const string directory = "Assets/Materials/Demo";
            System.IO.Directory.CreateDirectory(directory);
            var path = directory + "/" + name + ".mat";
            var material = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (material == null) { material = new Material(Shader.Find("Standard")); AssetDatabase.CreateAsset(material, path); }
            material.color = color; material.SetFloat("_Glossiness", 0.15f);
            if (texture != null) material.mainTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(texture);
            return material;
        }
        private static void Sword(GameObject parent)
        {
            var model = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/ThirdParty/Quaternius/Weapons/Warrior_Sword.fbx");
            if (model == null) return;
            parent.GetComponent<Renderer>().enabled = false; parent.transform.localScale = Vector3.one;
            var pivot = new GameObject("SwordVisualPivot").transform;
            var sword = (GameObject)PrefabUtility.InstantiatePrefab(model);
            sword.transform.SetParent(pivot, true);
            var renderers = sword.GetComponentsInChildren<Renderer>();
            var bounds = renderers[0].bounds;
            foreach (var renderer in renderers) bounds.Encapsulate(renderer.bounds);
            sword.transform.position -= bounds.center;
            pivot.SetParent(parent.transform, false);
            pivot.localScale = Vector3.one * (1.4f / bounds.size.y);
            pivot.localRotation = Quaternion.Euler(90, 0, 0);
            var material = Material("OldIronSword", Color.white, "Assets/ThirdParty/Quaternius/Weapons/Warrior_Sword_Texture.png");
            foreach (var renderer in sword.GetComponentsInChildren<Renderer>()) renderer.sharedMaterial = material;
            var marker = GameObject.CreatePrimitive(PrimitiveType.Cube);
            marker.name = "PickupMarker"; marker.transform.SetParent(parent.transform, false);
            marker.transform.localPosition = new Vector3(0, -0.22f, 0); marker.transform.localRotation = Quaternion.Euler(0, 45, 0);
            marker.transform.localScale = new Vector3(0.38f, 0.035f, 0.38f); Object.DestroyImmediate(marker.GetComponent<Collider>());
            var markerMaterial = Material("PickupGold", new Color(0.8f, 0.65f, 0.3f));
            markerMaterial.EnableKeyword("_EMISSION"); markerMaterial.SetColor("_EmissionColor", new Color(0.5f, 0.35f, 0.08f));
            marker.GetComponent<Renderer>().sharedMaterial = markerMaterial;
            var light = marker.AddComponent<Light>(); light.type = LightType.Point; light.range = 2.5f; light.intensity = 1f; light.color = new Color(1f, 0.8f, 0.4f);
            Debug.Log("EVE_SWORD size " + bounds.size);
            var collider = parent.GetComponent<BoxCollider>();
            if (collider != null) { collider.size = new Vector3(0.4f, 0.4f, 1.6f); collider.center = Vector3.zero; }
        }
        private static void Torch(Vector3 position, Transform root)
        {
            var item = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            item.name = "Torch"; item.transform.SetParent(root); item.transform.position = position;
            item.transform.localScale = new Vector3(0.09f, 0.35f, 0.09f);
            Object.DestroyImmediate(item.GetComponent<Collider>());
            item.GetComponent<Renderer>().sharedMaterial = Material("TorchWood", new Color(0.18f, 0.12f, 0.07f));
            var flame = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            flame.name = "Flame"; flame.transform.SetParent(root); flame.transform.position = position + Vector3.up * 0.4f;
            flame.transform.localScale = new Vector3(0.18f, 0.35f, 0.18f); Object.DestroyImmediate(flame.GetComponent<Collider>());
            var material = Material("Flame", new Color(1f, 0.61f, 0.16f));
            material.EnableKeyword("_EMISSION"); material.SetColor("_EmissionColor", new Color(2f, 0.75f, 0.15f));
            flame.GetComponent<Renderer>().sharedMaterial = material;
            var light = flame.AddComponent<Light>(); light.type = LightType.Point; light.range = 8; light.intensity = 3;
            light.color = new Color(1f, 0.66f, 0.3f); light.shadows = LightShadows.Soft;
        }
    }
}
