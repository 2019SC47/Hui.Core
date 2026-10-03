using ProjectEve.Gameplay.Combat;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    [RequireComponent(typeof(AudioSource))]
    public sealed class PlayerFeedback : MonoBehaviour
    {
        private AudioSource _source;
        private PlayerCombat _combat;
        private Health _health;
        private AudioClip _swing, _hit, _hurt;
        private void Awake()
        {
            _source = GetComponent<AudioSource>(); _source.playOnAwake = false;
            _combat = GetComponent<PlayerCombat>(); _health = GetComponent<Health>();
            _swing = Clip("SwordSwing", 0.15f, 750f, 0.9f);
            _hit = Clip("SwordImpact", 0.12f, 160f, 0.4f);
            _hurt = Clip("PlayerImpact", 0.18f, 85f, 0.2f);
            _combat.AttackStarted += Swing; _combat.HitConfirmed += Hit; _health.Damaged += Hurt;
        }
        private void Update() => _source.volume = DemoSettings.Current.effectsVolume * 0.4f;
        private void Swing() => _source.PlayOneShot(_swing);
        private void Hit() => _source.PlayOneShot(_hit);
        private void Hurt() => _source.PlayOneShot(_hurt);
        private static AudioClip Clip(string name, float duration, float frequency, float noiseWeight)
        {
            const int rate = 22050;
            var samples = new float[Mathf.RoundToInt(rate * duration)]; var random = new System.Random(47);
            for (var index = 0; index < samples.Length; index++)
            {
                var time = index / (float)rate; var envelope = Mathf.Sin(Mathf.PI * time / duration) * Mathf.Exp(-time * 10f);
                samples[index] = (Mathf.Sin(2f * Mathf.PI * frequency * time) * (1 - noiseWeight) + ((float)random.NextDouble() * 2 - 1) * noiseWeight) * envelope;
            }
            var clip = AudioClip.Create(name, samples.Length, 1, rate, false); clip.SetData(samples, 0); return clip;
        }
        private void OnDestroy()
        {
            if (_combat != null) { _combat.AttackStarted -= Swing; _combat.HitConfirmed -= Hit; }
            if (_health != null) _health.Damaged -= Hurt;
            Destroy(_swing); Destroy(_hit); Destroy(_hurt);
        }
    }
}
