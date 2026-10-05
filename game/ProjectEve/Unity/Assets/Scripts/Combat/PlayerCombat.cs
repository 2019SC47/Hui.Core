using System.Collections;
using System.Collections.Generic;
using ProjectEve.Gameplay.Demo;
using ProjectEve.Gameplay.Player;
using UnityEngine;
using UnityEngine.InputSystem;

namespace ProjectEve.Gameplay.Combat
{
    [RequireComponent(typeof(Health), typeof(PlayerMotor))]
    public sealed class PlayerCombat : MonoBehaviour
    {
        [SerializeField] private Transform sword;
        [SerializeField] private bool boneAnimatedSword;
        private Health _health;
        private PlayerMotor _motor;
        private float _dodgeUntil;
        private float _bufferUntil;
        private bool _bufferHeavy;
        public event System.Action AttackStarted;
        public event System.Action HitConfirmed;
        public event System.Action<Vector3> HitAt;
        public Transform Sword => sword;
        public bool HasSword { get; private set; }
        public bool IsAttacking { get; private set; }
        public float AttackDuration { get; private set; }
        public float AttackWindup { get; private set; }
        public float AttackElapsed { get; private set; }
        public int AttackSequence { get; private set; }
        public bool IsDodging => Time.time < _dodgeUntil;
        public float Stamina { get; private set; } = 100f;
        public const float DodgeCost = 30f;
        public void SetSword(Transform value, bool animated = false) { sword = value; boneAnimatedSword = animated; }
        private void Awake()
        {
            _health = GetComponent<Health>();
            _motor = GetComponent<PlayerMotor>();
            if (sword != null) sword.gameObject.SetActive(false);
        }
        public void EquipSword()
        {
            HasSword = true;
            if (sword != null) sword.gameObject.SetActive(true);
        }
        private void Update()
        {
            if (!CaveDemoSession.CanPlay || _health.IsDead) return;
            if (CaveDemoSession.Instance != null && CaveDemoSession.Instance.DialogueInputBlocked) return;
            if (!IsDodging) Stamina = Mathf.Min(100f, Stamina + 22f * Time.deltaTime);
            if (Keyboard.current != null && Keyboard.current.spaceKey.wasPressedThisFrame) TryDodge();
            var mouse = Mouse.current;
            if (mouse == null) return;
            if (mouse.leftButton.wasPressedThisFrame) RequestAttack(false);
            else if (mouse.rightButton.wasPressedThisFrame) RequestAttack(true);
        }
        private void RequestAttack(bool heavy)
        {
            if (IsAttacking) { _bufferHeavy = heavy; _bufferUntil = Time.time + 0.18f; }
            else TryAttack(heavy);
        }
        public bool TryDodge()
        {
            if (!CaveDemoSession.CanPlay || _health.IsDead || IsDodging || IsAttacking || Stamina < DodgeCost) return false;
            Stamina -= DodgeCost;
            _motor.BeginDodge();
            _dodgeUntil = Time.time + 0.28f;
            _health.GrantInvulnerability(0.28f);
            return true;
        }
        public bool TryAttack(bool heavy)
        {
            if (!CaveDemoSession.CanPlay || !HasSword || _health.IsDead || IsAttacking || IsDodging) return false;
            StartCoroutine(Attack(heavy));
            return true;
        }
        private IEnumerator Attack(bool heavy)
        {
            IsAttacking = true;
            var windup = heavy ? 0.4f : 0.24f;
            AttackWindup = windup;
            AttackElapsed = 0f;
            AttackDuration = windup + (heavy ? 0.45f : 0.2f);
            AttackSequence++;
            AttackStarted?.Invoke();
            var struck = false;
            while (AttackElapsed < AttackDuration)
            {
                AttackElapsed = Mathf.Min(AttackDuration, AttackElapsed + Time.deltaTime);
                if (sword != null && !boneAnimatedSword) sword.localRotation = Quaternion.Euler(0f, Mathf.Lerp(-70f, 90f, AttackElapsed / windup), 0f);
                if (!struck && AttackElapsed >= windup)
                {
                    struck = true;
                    if (!_health.IsDead && CaveDemoSession.CanPlay) Strike(heavy ? 45f : 20f, heavy ? 2.5f : 2.1f);
                }
                yield return null;
            }
            if (sword != null && !boneAnimatedSword) sword.localRotation = Quaternion.identity;
            IsAttacking = false;
            if (_bufferUntil > Time.time) { _bufferUntil = 0; TryAttack(_bufferHeavy); }
        }
        private void Strike(float damage, float reach)
        {
            var hitEnemies = new HashSet<CaveEnemy>();
            foreach (var collider in Physics.OverlapSphere(transform.position, reach, ~0, QueryTriggerInteraction.Ignore))
            {
                var enemy = collider.GetComponentInParent<CaveEnemy>();
                if (enemy == null || !hitEnemies.Add(enemy)) continue;
                var direction = enemy.transform.position - transform.position;
                direction.y = 0f;
                if (Vector3.Angle(transform.forward, direction) > 65f) continue;
                if (Physics.Linecast(transform.position, enemy.transform.position, out var hit, ~0, QueryTriggerInteraction.Ignore)
                    && hit.collider.GetComponentInParent<CaveEnemy>() != enemy) continue;
                if (enemy.GetComponent<Health>().TakeDamage(damage))
                {
                    HitConfirmed?.Invoke();
                    HitAt?.Invoke(enemy.transform.position);
                }
            }
        }
    }
}
