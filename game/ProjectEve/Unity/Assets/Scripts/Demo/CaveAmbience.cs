using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    [RequireComponent(typeof(AudioSource))]
    public sealed class CaveAmbience : MonoBehaviour
    {
        private AudioClip _clip;
        private AudioSource _source;
        private void Awake()
        {
            const int sampleRate = 22050;
            var samples = new float[sampleRate * 8];
            var random = new System.Random(47);
            var wind = 0f;
            for (var index = 0; index < samples.Length; index++)
            {
                wind = wind * 0.98f + ((float)random.NextDouble() * 2f - 1f) * 0.02f;
                var time = index / (float)sampleRate;
                var dropTime = time % 2f;
                var drip = Mathf.Sin(dropTime * 2800f) * Mathf.Exp(-dropTime * 28f) * 0.15f;
                samples[index] = wind * 0.5f + drip;
            }
            _clip = AudioClip.Create("PrototypeCaveWindAndDrips", samples.Length, 1, sampleRate, false);
            _clip.SetData(samples, 0);
            var source = GetComponent<AudioSource>();
            _source = source;
            source.clip = _clip;
            source.loop = true;
            source.volume = 0.3f * DemoSettings.Current.ambienceVolume;
            source.Play();
        }
        private void Update() { if (_source != null) _source.volume = 0.3f * DemoSettings.Current.ambienceVolume; }
        private void OnDestroy() { if (_clip != null) Destroy(_clip); }
    }
}
