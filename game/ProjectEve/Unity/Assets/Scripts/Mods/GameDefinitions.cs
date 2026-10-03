using System;
using UnityEngine;

namespace ProjectEve.Gameplay.Mods
{
    [Serializable] public sealed class PlayerDefinition
    {
        public float moveSpeed = 5f, acceleration = 32f, braking = 45f, turnSpeed = 900f;
        public static PlayerDefinition Read() => ModRegistry.Current?.Get("player", "traveler", new PlayerDefinition(),
            value => Valid(value.moveSpeed, .5f, 12) && Valid(value.acceleration, 5, 100) && Valid(value.braking, 5, 100) && Valid(value.turnSpeed, 90, 1440)) ?? new PlayerDefinition();
        private static bool Valid(float value, float min, float max) => float.IsFinite(value) && value >= min && value <= max;
    }
    [Serializable] public sealed class EnemyDefinition
    {
        public float health = 65f, moveSpeed = 2.2f, damage = 15f, detectionRange = 7f, windup = .85f, recovery = 1.2f;
        public static EnemyDefinition Read() => ModRegistry.Current?.Get("enemy", "skeleton", new EnemyDefinition(),
            value => Valid(value.health, 1, 1000) && Valid(value.moveSpeed, .1f, 10) && Valid(value.damage, 1, 100)
                && Valid(value.detectionRange, 2, 30) && Valid(value.windup, .15f, 5) && Valid(value.recovery, .1f, 5)) ?? new EnemyDefinition();
        private static bool Valid(float value, float min, float max) => float.IsFinite(value) && value >= min && value <= max;
    }
    [Serializable] public sealed class ChapterRewardDefinition
    {
        public int chest = 5, completion = 8;
        public static ChapterRewardDefinition Read() => ModRegistry.Current?.Get("reward", "chapter-a", new ChapterRewardDefinition(),
            value => value.chest >= 1 && value.chest <= 1000 && value.completion >= 1 && value.completion <= 1000) ?? new ChapterRewardDefinition();
    }
    public sealed class ModPlayerAppearance : MonoBehaviour
    {
        private Texture2D _texture;
        private Material[] _materials;
        private void Start()
        {
            _texture = ModRegistry.Current?.LoadTexture("player-skin");
            if (_texture == null) return;
            var materials = new System.Collections.Generic.List<Material>();
            foreach (var renderer in GetComponentsInChildren<Renderer>())
            {
                if (renderer.name.ToLowerInvariant().Contains("sword") || renderer.transform == transform) continue;
                foreach (var material in renderer.materials) { material.mainTexture = _texture; materials.Add(material); }
            }
            _materials = materials.ToArray();
        }
        private void OnDestroy()
        {
            if (_texture != null) Destroy(_texture);
            if (_materials != null) foreach (var material in _materials) Destroy(material);
        }
    }
}
