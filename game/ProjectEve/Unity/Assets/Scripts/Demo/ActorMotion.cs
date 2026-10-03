using ProjectEve.Gameplay.Combat;
using ProjectEve.Gameplay.Player;
using UnityEngine;

namespace ProjectEve.Gameplay.Demo
{
    public sealed class ActorMotion : MonoBehaviour
    {
        private Animator _animator;
        private PlayerCombat _combat;
        private PlayerMotor _motor;
        private CaveEnemy _enemy;
        private Vector3 _lastPosition;
        private string _state;
        private int _attackSequence;
        [SerializeField] private float attackLength = 1f;
        public void ConfigureAttackLength(float value) => attackLength = value;
        private void Awake()
        {
            _animator = GetComponent<Animator>();
            _combat = GetComponentInParent<PlayerCombat>();
            _motor = GetComponentInParent<PlayerMotor>();
            _enemy = GetComponentInParent<CaveEnemy>();
            _lastPosition = transform.position;
        }
        private void LateUpdate()
        {
            var moving = (transform.position - _lastPosition).sqrMagnitude > 0.00001f;
            _lastPosition = transform.position;
            var next = _motor != null ? (_combat.HasSword ? "ArmedLocomotion" : "Locomotion") : "Idle";
            if (_combat != null)
            {
                var rate = !_combat.IsAttacking ? 0f : _combat.AttackElapsed < _combat.AttackWindup
                    ? attackLength * 0.52f / _combat.AttackWindup
                    : attackLength * 0.2f / (_combat.AttackDuration - _combat.AttackWindup);
                _animator.SetFloat("AttackRate", rate);
            }
            if (_motor != null) _animator.SetFloat("Speed", CaveDemoSession.CanPlay ? _motor.Speed / 5f : 0f, 0.08f, Time.deltaTime);
            if (CaveDemoSession.CanPlay)
            {
                if (_combat != null && _combat.IsDodging) next = "Roll";
                else if ((_combat != null && _combat.IsAttacking) || (_enemy != null && _enemy.IsWindingUp)) next = "Attack";
                else if (_motor == null && moving) next = "Run";
            }
            var newAttack = next == "Attack" && _combat != null && _attackSequence != _combat.AttackSequence;
            if ((next == _state && !newAttack) || !_animator.HasState(0, Animator.StringToHash(next))) return;
            if (newAttack) _attackSequence = _combat.AttackSequence;
            _state = next;
            _animator.speed = next == "Roll" ? 1f / 0.28f : 1f;
            _animator.CrossFadeInFixedTime(next, next == "Attack" || next == "Roll" ? 0.05f : 0.16f);
        }
    }
}
