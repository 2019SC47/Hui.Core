using System;
using UnityEngine;

namespace ProjectEve.Gameplay.Combat
{
    public sealed class Health : MonoBehaviour
    {
        [SerializeField] private float maximum = 100f;
        private float _immuneUntil;
        public float Maximum => maximum;
        public float Current { get; private set; }
        public bool IsDead => Current <= 0f;
        public event Action Died;
        public event Action Damaged;
        private void Awake() => Current = maximum;
        public void Configure(float value) { maximum = value; Current = value; }
        public void Restore(float value) { Current = Mathf.Clamp(value, 1f, maximum); _immuneUntil = 0f; }
        public void GrantInvulnerability(float duration) => _immuneUntil = Mathf.Max(_immuneUntil, Time.time + duration);
        public bool TakeDamage(float amount)
        {
            if (amount <= 0f || IsDead || Time.time < _immuneUntil) return false;
            Current = Mathf.Max(0f, Current - amount);
            Damaged?.Invoke();
            if (IsDead) Died?.Invoke();
            return true;
        }
    }
}
