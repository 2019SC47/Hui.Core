using System.IO;
using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Demo;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace ProjectEve.EditorTools
{
    public static class ChapterOneBuilder
    {
        public const string ScenePath = "Assets/Scenes/02_ChapterOneDemo.unity";
        private const string NaturePath = "Assets/ThirdParty/Kenney/Nature/Models/FBX format/";
        public static void Build()
        {
            var player = GameObject.Find("Player");
            player.transform.position = new Vector3(-8, 1, -12);
            Object.DestroyImmediate(GameObject.Find("Celes_Cave"));
            Object.DestroyImmediate(GameObject.Find("BrokenSarcophagusBase"));
            Object.DestroyImmediate(GameObject.Find("SarcophagusLid"));
            var companion = StorySceneBuilder.Companion(player.transform, new Vector3(-9,.05f,-10), "Celes_Forest");
            var area = new GameObject("ChapterOneArea").AddComponent<ChapterOneArea>();
            var original = GameObject.Find("CaveEnemy_Prototype");
            var positions = new[] { new Vector3(-3, 1, 0), new Vector3(-1, 1, 4), new Vector3(10, 1, 9), new Vector3(12, 1, 13) };
            var enemies = new GameObject[positions.Length];
            for (var index = 0; index < enemies.Length; index++)
            {
                enemies[index] = Object.Instantiate(original, positions[index], Quaternion.identity);
                enemies[index].name = "ChapterEnemy_" + index;
                enemies[index].GetComponent<CaveEnemy>().Configure(player.transform, enemies[index].transform.Find("Visual").GetComponentInChildren<Renderer>());
            }
            Object.DestroyImmediate(original);
            foreach (var name in new[] { "Ground", "WestWall", "EastWall", "RearWall", "BendWest", "BendEast", "CaveExitMarker", "CaveArt_Kenney", "CarvedStone", "OldIronSword", "CaveExit", "OutsideGround", "ExitLight", "CaveAmbience" })
                Object.DestroyImmediate(GameObject.Find(name));
            var root = new GameObject("ChapterOneEnvironment").transform;
            Block("Meadow", new Vector3(0, -.5f, 0), new Vector3(40, 1, 50), Surface("Meadow", new Color(.13f, .17f, .20f)), root);
            Path(root);
            var stone = Surface("TrailStone", new Color(.46f, .47f, .4f));
            for (var index = 0; index < 9; index++)
                Block("SteppingStone", new Vector3(2 + index * 1.1f, .035f, 5 + index * .55f), new Vector3(.8f, .08f, .65f), stone, root).transform.rotation = Quaternion.Euler(0, index * 31, 0);
            var soil = Surface("CampWood", new Color(.24f, .17f, .105f));
            var camp = new GameObject("Campfire"); camp.transform.position = new Vector3(-10, .5f, -12); camp.transform.SetParent(root);
            camp.AddComponent<SphereCollider>().radius = 1f; camp.GetComponent<SphereCollider>().isTrigger = true;
            camp.AddComponent<ChapterInteraction>().Configure(area, ChapterInteraction.InteractionKind.Camp);
            for (var index = 0; index < 6; index++)
            {
                var angle = index * Mathf.PI / 3;
                Block("FireRing", camp.transform.position + new Vector3(Mathf.Cos(angle) * .65f, -.28f, Mathf.Sin(angle) * .65f), new Vector3(.45f, .32f, .4f), stone, root);
            }
            Block("Logs", camp.transform.position + Vector3.down * .3f, new Vector3(1, .2f, .35f), soil, root);
            var ember = Surface("Ember", new Color(1, .6f, .12f)); ember.EnableKeyword("_EMISSION"); ember.SetColor("_EmissionColor", new Color(2, .6f, .08f));
            var fire = GameObject.CreatePrimitive(PrimitiveType.Sphere); fire.transform.SetParent(camp.transform, false); fire.transform.localScale = new Vector3(.35f, .6f, .35f);
            Object.DestroyImmediate(fire.GetComponent<Collider>()); fire.GetComponent<Renderer>().sharedMaterial = ember;
            var light = camp.AddComponent<Light>(); light.type = LightType.Point; light.range = 7; light.intensity = 2; light.color = new Color(1, .7f, .32f);
            Block("CampBench", new Vector3(-12, .5f, -10), new Vector3(2, .5f, .6f), soil, root);
            Block("SupplyCrate", new Vector3(-11.5f, .45f, -14), new Vector3(.9f, .9f, .9f), soil, root);
            var sign = Block("TrailMarker", new Vector3(1, .8f, 3), new Vector3(.22f, 1.6f, .22f), soil, root);
            sign.GetComponent<Collider>().isTrigger = true; sign.AddComponent<ChapterInteraction>().Configure(area, ChapterInteraction.InteractionKind.Trail);
            Block("TrailSign", new Vector3(1, 1.5f, 3), new Vector3(1.25f, .35f, .2f), soil, sign.transform);
            var chest = Block("ChapterChest", new Vector3(13, .48f, 16), new Vector3(1.4f, .95f, .9f), soil, root);
            chest.GetComponent<Collider>().isTrigger = true; chest.AddComponent<ChapterInteraction>().Configure(area, ChapterInteraction.InteractionKind.Chest);
            var gold = Surface("ChestTrim", new Color(.7f, .57f, .24f));
            foreach (var offset in new[] { -.45f, .45f }) Block("ChestStrap", chest.transform.position + new Vector3(offset, 0, 0), new Vector3(.1f, 1f, .95f), gold, chest.transform);
            area.Configure(enemies, chest);
            area.ConfigureNavigation(player.transform, sign.transform, camp.transform);
            Nature(root);
            foreach (var side in new[] { -1, 1 }) Block("Boundary", new Vector3(side * 19.5f, 1, 0), new Vector3(1, 3, 50), stone, root).GetComponent<Renderer>().enabled = false;
            foreach (var side in new[] { -1, 1 }) Block("Boundary", new Vector3(0, 1, side * 24.5f), new Vector3(40, 3, 1), stone, root).GetComponent<Renderer>().enabled = false;
            RenderSettings.ambientLight = new Color(.24f, .28f, .39f); RenderSettings.fogColor = new Color(.065f, .075f, .13f); RenderSettings.fogStartDistance = 22; RenderSettings.fogEndDistance = 65;
            var sun = GameObject.Find("Moonlight").GetComponent<Light>(); sun.color = new Color(.64f,.72f,1f); sun.intensity = .8f;
            sun.transform.rotation = Quaternion.Euler(48, -35, 0); Camera.main.backgroundColor = RenderSettings.fogColor;
            StorySceneBuilder.Forest(player, companion);
            EditorSceneManager.SaveScene(EditorSceneManager.GetActiveScene(), ScenePath);
        }
        private static void Nature(Transform root)
        {
            if (!Directory.Exists(NaturePath)) throw new System.InvalidOperationException("Import the CC0 Nature Kit before building Chapter One.");
            var models = Directory.GetFiles(NaturePath, "*.fbx");
            var trees = System.Array.FindAll(models, path => PathName(path).StartsWith("tree_pine") || PathName(path) == "tree_oak" || PathName(path) == "tree_oak_dark");
            var rocks = System.Array.FindAll(models, path => PathName(path).StartsWith("rock"));
            var plants = System.Array.FindAll(models, path => PathName(path).StartsWith("plant") || PathName(path).StartsWith("grass"));
            if (trees.Length == 0 || rocks.Length == 0) throw new System.InvalidOperationException("Nature Kit tree/rock models missing.");
            var random = new System.Random(42);
            PlaceNatural(NaturePath + "tent_detailedOpen.fbx", root, new Vector3(-12, 0, -15), 2.4f, 20, false);
            PlaceNatural(NaturePath + "campfire_stones.fbx", root, new Vector3(-10, 0, -12), .65f, 0, false);
            PlaceNatural(NaturePath + "bed.fbx", root, new Vector3(-11, 0, -14), .45f, 20, false);
            for (var index = 0; index < 100; index++)
            {
                var x = (float)random.NextDouble() * 36 - 18; var z = (float)random.NextDouble() * 46 - 23;
                if (Vector2.Distance(new Vector2(x, z), new Vector2(-9, -12)) < 4 || Vector2.Distance(new Vector2(x, z), new Vector2(13, 16)) < 3) continue;
                var pathX = z < 5 ? -8 + (z + 12) * .47f : 13;
                if (Mathf.Abs(x - pathX) < 3.5f || (z > 3 && z < 9 && x > -2 && x < 14)) continue;
                var tree = index % 4 != 0;
                var choices = tree ? trees : rocks;
                PlaceNatural(choices[random.Next(choices.Length)], root, new Vector3(x, 0, z), tree ? 3f + (float)random.NextDouble() * 2.4f : .7f + (float)random.NextDouble(), random.Next(360), tree);
            }
            if (plants.Length > 0)
                for (var index = 0; index < 55; index++) PlaceNatural(plants[random.Next(plants.Length)], root, new Vector3((float)random.NextDouble() * 36 - 18, 0, (float)random.NextDouble() * 46 - 23), .2f + (float)random.NextDouble() * .3f, random.Next(360), false);
        }
        private static string PathName(string path) => System.IO.Path.GetFileNameWithoutExtension(path).ToLowerInvariant();
        private static void PlaceNatural(string path, Transform root, Vector3 position, float height, float yaw, bool collision)
        {
            var actor = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(path.Replace('\\', '/')));
            var renderers = actor.GetComponentsInChildren<Renderer>(); var bounds = renderers[0].bounds;
            foreach (var renderer in renderers) bounds.Encapsulate(renderer.bounds);
            var scale = height / Mathf.Max(.1f, bounds.size.y);
            actor.transform.SetParent(root, false); actor.transform.localScale = Vector3.one * scale;
            actor.transform.position = position - Vector3.up * bounds.min.y * scale; actor.transform.rotation = Quaternion.Euler(0, yaw, 0);
            foreach (var renderer in renderers)
            {
                var materials = renderer.sharedMaterials;
                for (var index = 0; index < materials.Length; index++)
                {
                    var source = materials[index];
                    var color = source != null && source.HasProperty("_Color") ? source.color : new Color(.4f, .5f, .3f);
                    var brightness = Mathf.Max(color.r, color.g, color.b);
                    if (source != null && source.name.ToLowerInvariant().Contains("stone"))
                        color = new Color(brightness * .55f, brightness * .57f, brightness * .53f);
                    else if (color.g > color.r * 1.2f && color.b > color.r * 1.15f)
                        color = new Color(.13f + brightness * .16f, .22f + brightness * .3f, .11f + brightness * .15f);
                    else if (color.r > color.g * 1.15f)
                        color = new Color(brightness * .48f, brightness * .32f, brightness * .2f);
                    else if (color.r > .6f && color.g > .6f && color.b > .6f)
                        color = new Color(brightness * .64f, brightness * .66f, brightness * .6f);
                    materials[index] = Surface("Nature_" + (source != null ? source.name : "Fallback") + "_" + ColorUtility.ToHtmlStringRGB(color), color);
                }
                renderer.sharedMaterials = materials;
            }
            if (collision) { var collider = actor.AddComponent<CapsuleCollider>(); collider.height = height / scale; collider.radius = .28f / scale; collider.center = new Vector3(0, height / (2 * scale), 0); }
        }
        private static void Path(Transform root)
        {
            var material = Surface("DirtPath", new Color(.27f, .25f, .27f));
            var points = new[] { new Vector3(-8, .02f, -18), new Vector3(-8, .02f, -12), new Vector3(-5, .02f, -6), new Vector3(-2, .02f, 0), new Vector3(0, .02f, 5), new Vector3(6, .02f, 6), new Vector3(12, .02f, 9), new Vector3(13, .02f, 17) };
            for (var index = 1; index < points.Length; index++)
            {
                var direction = points[index] - points[index - 1];
                var segment = Block("Trail", (points[index] + points[index - 1]) * .5f, new Vector3(3, .04f, direction.magnitude + .7f), material, root);
                segment.transform.rotation = Quaternion.LookRotation(direction); Object.DestroyImmediate(segment.GetComponent<Collider>());
            }
        }
        private static Material Surface(string name, Color color)
        {
            var path = "Assets/Materials/Demo/" + name + ".mat"; var material = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (material == null) { material = new Material(Shader.Find("Standard")); AssetDatabase.CreateAsset(material, path); }
            material.color = color; material.SetFloat("_Glossiness", .05f); return material;
        }
        private static GameObject Block(string name, Vector3 position, Vector3 size, Material material, Transform parent)
        {
            var block = GameObject.CreatePrimitive(PrimitiveType.Cube); block.name = name; block.transform.SetParent(parent, true);
            block.transform.position = position; block.transform.localScale = size; block.GetComponent<Renderer>().sharedMaterial = material; return block;
        }
    }
}
