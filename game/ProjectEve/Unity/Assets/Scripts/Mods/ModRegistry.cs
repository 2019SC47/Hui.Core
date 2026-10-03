using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

namespace ProjectEve.Gameplay.Mods
{
    [Serializable] public sealed class ModManifest
    {
        public int apiVersion = 1;
        public string id, name, version;
        public bool enabled = true;
        public int priority;
        public string[] dependencies;
        public ModContent[] content;
    }
    [Serializable] public sealed class ModContent { public string kind, id, file; }

    public sealed class ModRegistry
    {
        private sealed class Definition { public string path, json, owner; }
        private sealed class Candidate { public string root; public ModManifest manifest; }
        private static readonly Regex Identifier = new Regex("^[a-z][a-z0-9._-]{0,63}$");
        private readonly Dictionary<string, Definition> _definitions = new Dictionary<string, Definition>();
        private readonly List<ModManifest> _loaded = new List<ModManifest>();
        private readonly List<string> _issues = new List<string>();
        public static ModRegistry Current { get; private set; }
        public IReadOnlyList<ModManifest> Loaded => _loaded;
        public IReadOnlyList<string> Issues => _issues;
        public static string PortableDirectory => Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Mods");
        public static string UserDirectory => Path.Combine(Application.persistentDataPath, "Mods");
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Initialize()
        {
            Current = new ModRegistry();
            var arguments = Environment.GetCommandLineArgs();
            if (Demo.DemoSettings.IsAutomation && !Array.Exists(arguments, value => value == "-eveModCheck")) return;
            var index = Array.IndexOf(arguments, "-eveMods");
            if (index >= 0 && index + 1 < arguments.Length) Current.Load(arguments[index + 1]);
            else Current.Load(PortableDirectory, UserDirectory);
            foreach (var issue in Current.Issues) Debug.LogWarning("Project Eve Mod: " + issue);
        }
        public void Load(params string[] roots)
        {
            _definitions.Clear(); _loaded.Clear(); _issues.Clear();
            var candidates = new Dictionary<string, Candidate>();
            foreach (var root in roots)
            {
                if (!Directory.Exists(root)) continue;
                try
                {
                    foreach (var folder in Directory.GetDirectories(root).OrderBy(path => path, StringComparer.Ordinal).Take(128))
                    {
                        try
                        {
                            if ((File.GetAttributes(folder) & FileAttributes.ReparsePoint) != 0) continue;
                            var manifestPath = SafeFile(folder, "mod.json");
                            if (manifestPath == null || !File.Exists(manifestPath)) continue;
                            if (new FileInfo(manifestPath).Length > 131072) throw new ArgumentException("manifest too large");
                            var manifest = JsonUtility.FromJson<ModManifest>(File.ReadAllText(manifestPath));
                            if (manifest == null || !manifest.enabled) continue;
                            if (manifest.apiVersion != 1 || !ValidId(manifest.id) || string.IsNullOrWhiteSpace(manifest.version)
                                || manifest.version.Length > 32 || string.IsNullOrWhiteSpace(manifest.name) || manifest.name.Length > 80)
                                throw new ArgumentException("unsupported API or invalid id/name/version");
                            if (candidates.ContainsKey(manifest.id)) throw new ArgumentException("duplicate mod id " + manifest.id);
                            candidates.Add(manifest.id, new Candidate { root = folder, manifest = manifest });
                        }
                        catch (Exception exception) when (ExpectedFailure(exception)) { _issues.Add(Path.GetFileName(folder) + ": " + exception.Message); }
                    }
                }
                catch (Exception exception) when (ExpectedFailure(exception)) { _issues.Add("mod directory: " + exception.Message); }
            }
            var pending = candidates.Values.OrderBy(candidate => candidate.manifest.priority).ThenBy(candidate => candidate.manifest.id, StringComparer.Ordinal).ToList();
            var loadedIds = new HashSet<string>();
            while (pending.Count > 0)
            {
                var ready = pending.Find(candidate => candidate.manifest.dependencies == null || candidate.manifest.dependencies.All(loadedIds.Contains));
                if (ready == null)
                {
                    foreach (var candidate in pending) _issues.Add(candidate.manifest.id + ": missing, failed or cyclic dependency");
                    break;
                }
                pending.Remove(ready);
                try
                {
                    var staged = new Dictionary<string, Definition>();
                    if (ready.manifest.content != null)
                    {
                        if (ready.manifest.content.Length > 256) throw new ArgumentException("too many definitions");
                        foreach (var content in ready.manifest.content)
                        {
                            if (content == null || !ValidId(content.kind) || !ValidId(content.id)) throw new ArgumentException("invalid content key");
                            var path = SafeFile(ready.root, content.file);
                            if (path == null || !File.Exists(path)) throw new ArgumentException("missing or invalid content file");
                            var texture = content.kind == "texture";
                            if (new FileInfo(path).Length > (texture ? 8388608 : 1048576)) throw new ArgumentException("content file too large");
                            var json = texture ? null : File.ReadAllText(path);
                            if (!texture && (!json.TrimStart().StartsWith("{") || !json.TrimEnd().EndsWith("}"))) throw new ArgumentException("content must be a JSON object");
                            if (!texture) JsonUtility.FromJson<ModContent>(json);
                            var key = content.kind + ":" + content.id;
                            if (staged.ContainsKey(key)) throw new ArgumentException("duplicate definition " + key);
                            staged.Add(key, new Definition { path = path, json = json, owner = ready.manifest.id });
                        }
                    }
                    foreach (var entry in staged)
                    {
                        if (_definitions.TryGetValue(entry.Key, out var previous)) Debug.Log("MOD_OVERRIDE " + entry.Key + " " + previous.owner + " -> " + ready.manifest.id);
                        _definitions[entry.Key] = entry.Value;
                    }
                    _loaded.Add(ready.manifest); loadedIds.Add(ready.manifest.id);
                }
                catch (Exception exception) when (ExpectedFailure(exception)) { _issues.Add(ready.manifest.id + ": " + exception.Message); }
            }
        }
        public T Get<T>(string kind, string id, T fallback, Func<T, bool> validate) where T : class
        {
            if (!_definitions.TryGetValue(kind + ":" + id, out var entry) || entry.json == null) return fallback;
            try
            {
                var value = JsonUtility.FromJson<T>(entry.json);
                if (value != null && validate(value)) return value;
                throw new ArgumentException("invalid data values");
            }
            catch (ArgumentException exception)
            {
                var issue = entry.owner + ": " + kind + ":" + id + " " + exception.Message;
                if (!_issues.Contains(issue)) _issues.Add(issue);
                return fallback;
            }
        }
        public Texture2D LoadTexture(string id)
        {
            if (!_definitions.TryGetValue("texture:" + id, out var entry)) return null;
            try
            {
                var texture = new Texture2D(2, 2); texture.name = "Mod_" + id;
                if (texture.LoadImage(File.ReadAllBytes(entry.path))) return texture;
                UnityEngine.Object.Destroy(texture); _issues.Add(entry.owner + ": invalid image " + id); return null;
            }
            catch (Exception exception) when (ExpectedFailure(exception)) { _issues.Add(entry.owner + ": texture read failed " + id); return null; }
        }
        private static bool ValidId(string value) => value != null && Identifier.IsMatch(value);
        private static bool ExpectedFailure(Exception exception) => exception is IOException || exception is UnauthorizedAccessException || exception is ArgumentException || exception is NotSupportedException;
        private static string SafeFile(string root, string relative)
        {
            if (string.IsNullOrWhiteSpace(relative) || Path.IsPathRooted(relative)) return null;
            var fullRoot = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
            var path = Path.GetFullPath(Path.Combine(root, relative));
            if (!path.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase)) return null;
            for (var current = path; !string.Equals(current + Path.DirectorySeparatorChar, fullRoot, StringComparison.OrdinalIgnoreCase); current = Path.GetDirectoryName(current))
                if ((File.Exists(current) || Directory.Exists(current)) && (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) return null;
            return path;
        }
    }
}
