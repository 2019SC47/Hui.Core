using System;
using System.IO;
using NUnit.Framework;
using ProjectEve.Gameplay.Mods;
using UnityEngine;

namespace ProjectEve.Tests
{
    public sealed class ModRegistryTests
    {
        private string _root;
        [SetUp] public void Setup() { _root = Path.Combine(Path.GetTempPath(), "ProjectEveModTests-" + Guid.NewGuid()); Directory.CreateDirectory(_root); }
        [TearDown] public void Cleanup() { if (Directory.Exists(_root)) Directory.Delete(_root, true); }
        private void Write(string id, int priority, string[] dependencies, string json, string file = "data.json", bool enabled = true)
        {
            var root = Path.Combine(_root, id); Directory.CreateDirectory(root);
            File.WriteAllText(Path.Combine(root, "mod.json"), JsonUtility.ToJson(new ModManifest
            {
                id = id, name = id, version = "1.0.0", priority = priority, enabled = enabled, dependencies = dependencies,
                content = new[] { new ModContent { kind = "player", id = "traveler", file = file } }
            }));
            if (file == "data.json") File.WriteAllText(Path.Combine(root, file), json);
        }
        [Test] public void DependencyLoadsBeforeOverrideRegardlessOfPriority()
        {
            Write("base", 20, null, "{\"moveSpeed\":5}");
            Write("override", -10, new[] { "base" }, "{\"moveSpeed\":7}");
            var registry = new ModRegistry(); registry.Load(_root);
            Assert.That(registry.Loaded[0].id, Is.EqualTo("base")); Assert.That(registry.Loaded[1].id, Is.EqualTo("override"));
            Assert.That(registry.Get("player", "traveler", new PlayerDefinition(), value => value.moveSpeed > 0).moveSpeed, Is.EqualTo(7));
        }
        [Test] public void MissingAndCyclicDependenciesDoNotLoad()
        {
            Write("missing", 0, new[] { "absent" }, "{}"); Write("left", 0, new[] { "right" }, "{}"); Write("right", 0, new[] { "left" }, "{}");
            var registry = new ModRegistry(); registry.Load(_root);
            Assert.That(registry.Loaded.Count, Is.Zero); Assert.That(registry.Issues.Count, Is.EqualTo(3));
        }
        [Test] public void BadJsonAndPathEscapeDoNotPreventValidMod()
        {
            Write("valid", 0, null, "{\"moveSpeed\":6}"); Write("bad", 1, null, "{bad json}");
            Write("escape", 2, null, "{}", "../outside.json");
            var registry = new ModRegistry(); registry.Load(_root);
            Assert.That(registry.Loaded.Count, Is.EqualTo(1)); Assert.That(registry.Issues.Count, Is.EqualTo(2));
            Assert.That(registry.Get("player", "traveler", new PlayerDefinition(), value => value.moveSpeed > 0).moveSpeed, Is.EqualTo(6));
        }
        [Test] public void DisabledModIsIgnoredAndInvalidValuesUseDefault()
        {
            Write("disabled", 0, null, "{\"moveSpeed\":9}", enabled: false); Write("invalid", 1, null, "{\"moveSpeed\":-2}");
            var registry = new ModRegistry(); registry.Load(_root);
            Assert.That(registry.Loaded.Count, Is.EqualTo(1));
            Assert.That(registry.Get("player", "traveler", new PlayerDefinition(), value => value.moveSpeed > 0).moveSpeed, Is.EqualTo(5));
            Assert.That(registry.Issues.Count, Is.EqualTo(1));
        }
    }
}
